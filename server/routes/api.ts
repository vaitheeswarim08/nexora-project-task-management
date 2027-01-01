import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { getStorageMode } from '../config/db.ts';
import { env } from '../config/env.ts';
import {
  authorize,
  requireAuth,
  signToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  handleTaskLifecycleAutomation,
  notifyUser,
  recordActivity,
  runDeadlineAutomation,
  syncProjectProgress,
} from '../services/automationService.ts';
import { generateId, repo } from '../services/repository.ts';
import { emitOrgEvent } from '../socket.ts';
import { DEFAULT_PROJECT_TEMPLATES } from '../../src/utils/templates.ts';
import {
  computeDashboardStats,
  computeMemberWorkloads,
  evaluateTaskRisk,
  isTaskBlocked,
} from '../../src/utils/risk.ts';
import { isValidHttpUrl } from '../../src/utils/format.ts';
import type { Task, UserRole } from '../../src/types/nexora.ts';

const router = Router();

// Upload directory confined inside workspace
const UPLOAD_DIR = path.resolve(process.cwd(), '.data', 'uploads');
const ALLOWED_MIME_PREFIXES = ['image/', 'application/pdf', 'text/plain', 'text/csv'];
const ALLOWED_EXACT_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/json',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(path.basename(file.originalname)).replace(/[^a-zA-Z0-9.]/g, '');
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext.slice(0, 12)}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed =
      ALLOWED_MIME_PREFIXES.some((p) => file.mimetype.startsWith(p)) ||
      ALLOWED_EXACT_MIMES.has(file.mimetype);
    if (!allowed) {
      cb(new Error('Unsupported file type. Upload images, PDF, text, CSV, JSON, or Office files.'));
      return;
    }
    cb(null, true);
  },
});

function handleError(res: Response, err: unknown, fallback = 'Request failed.'): void {
  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    res.status(400).json({ error: first ? `${first.path.join('.') || 'Input'}: ${first.message}` : 'Invalid input.' });
    return;
  }
  console.error('[NEXORA API]', err instanceof Error ? err.message : err);
  res.status(500).json({ error: fallback });
}

// Validation schemas
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(6).max(128),
  organizationName: z.string().trim().min(2).max(120),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(150),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().optional(),
});

const projectCreateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().max(2000).optional().default(''),
  startDate: z.string().min(4),
  dueDate: z.string().min(4),
  priority: z.enum(['Low', 'Medium', 'High', 'Critical']).default('Medium'),
  status: z.enum(['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled']).default('Planning'),
  managerId: z.string().min(1).optional(),
  memberIds: z.array(z.string()).optional().default([]),
  category: z.string().max(80).optional().default('General'),
  budget: z.string().max(60).optional().default(''),
});

const taskCreateSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(2).max(200),
  description: z.string().max(4000).optional().default(''),
  status: z.enum(['To Do', 'In Progress', 'In Review', 'Completed']).default('To Do'),
  priority: z.enum(['Low', 'Medium', 'High', 'Critical']).default('Medium'),
  assigneeId: z.string().min(1).optional(),
  startDate: z.string().min(4).optional(),
  dueDate: z.string().min(4),
  labels: z.array(z.string().max(40)).max(10).optional().default([]),
  subtasks: z
    .array(z.object({ id: z.string().optional(), title: z.string().min(1).max(200), completed: z.boolean().default(false) }))
    .optional()
    .default([]),
  dependencyIds: z.array(z.string()).optional().default([]),
  estimatedHours: z.number().min(0).max(1000).optional().default(4),
});

const commentCreateSchema = z.object({
  taskId: z.string().optional(),
  projectId: z.string().optional(),
  content: z.string().trim().min(1).max(2500),
});

const decisionCreateSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(3).max(200),
  problem: z.string().trim().min(3).max(2500),
  solution: z.string().trim().min(3).max(2500),
  reasoning: z.string().max(2500).optional().default(''),
  decidedAt: z.string().optional(),
  impact: z.enum(['Low', 'Medium', 'High']).default('Medium'),
});

// Simple per-IP in-memory rate limit for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

// ==========================================
// PUBLIC HEALTH & TEMPLATES
// ==========================================
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'NEXORA API',
    storageMode: getStorageMode(),
    cloudinaryConfigured: Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret),
    timestamp: new Date().toISOString(),
  });
});

router.get('/templates', (_req, res) => {
  res.json({ templates: DEFAULT_PROJECT_TEMPLATES });
});

// ==========================================
// AUTHENTICATION
// ==========================================
router.post('/auth/register', async (req, res) => {
  try {
    if (!checkAuthRateLimit(req.ip || 'local')) {
      res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
      return;
    }

    const input = registerSchema.parse(req.body);
    const existing = await repo.findUserByEmail(input.email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const orgId = generateId('org');
    const userId = generateId('usr');
    const passwordHash = await bcrypt.hash(input.password, 10);

    const organization = await repo.createOrganization({
      id: orgId,
      name: input.organizationName,
      industry: 'Technology',
      description: `${input.organizationName} workspace on NEXORA.`,
      website: '',
      ownerId: userId,
      timezone: 'UTC',
      createdAt: now,
    });

    const user = await repo.createUser({
      id: userId,
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash,
      role: 'Admin',
      jobTitle: 'Organization Admin',
      department: 'Leadership',
      organizationId: orgId,
      avatarUrl: '',
      bio: '',
      notificationPrefs: {
        taskAssigned: true,
        deadlineChanged: true,
        taskCompleted: true,
        comments: true,
        projectUpdates: true,
        memberJoined: true,
      },
      createdAt: now,
    });

    await recordActivity(
      orgId,
      userId,
      'organization',
      orgId,
      'created',
      `${user.name} created organization ${organization.name}`
    );

    const token = signToken(
      { userId: user.id, organizationId: orgId, role: user.role, email: user.email },
      false
    );

    res.status(201).json({ token, user, organization, storageMode: getStorageMode() });
  } catch (err) {
    handleError(res, err, 'Unable to create account.');
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    if (!checkAuthRateLimit(req.ip || 'local')) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
      return;
    }

    const input = loginSchema.parse(req.body);
    const stored = await repo.findUserByEmail(input.email);
    if (!stored) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(input.password, stored.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const organization = await repo.getOrganization(stored.organizationId);
    if (!organization) {
      res.status(404).json({ error: 'Associated organization not found.' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...user } = stored;
    const token = signToken(
      {
        userId: user.id,
        organizationId: user.organizationId,
        role: user.role,
        email: user.email,
      },
      Boolean(input.rememberMe)
    );

    res.json({ token, user, organization, storageMode: getStorageMode() });
  } catch (err) {
    handleError(res, err, 'Unable to sign in.');
  }
});

// Safe authenticated password change
router.post('/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6).max(128),
    });
    const input = schema.parse(req.body);
    const stored = await repo.findUserById(req.auth!.userId);
    if (!stored) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const ok = await bcrypt.compare(input.currentPassword, stored.passwordHash);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    await repo.updateUser(stored.id, { passwordHash });
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    handleError(res, err, 'Failed to update password.');
  }
});

router.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const stored = await repo.findUserById(req.auth!.userId);
    if (!stored) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const organization = await repo.getOrganization(stored.organizationId);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...user } = stored;
    res.json({ user, organization, storageMode: getStorageMode() });
  } catch (err) {
    handleError(res, err, 'Failed to load profile.');
  }
});

router.patch('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      jobTitle: z.string().trim().max(100).optional(),
      department: z.string().trim().max(100).optional(),
      bio: z.string().max(600).optional(),
      notificationPrefs: z
        .object({
          taskAssigned: z.boolean(),
          deadlineChanged: z.boolean(),
          taskCompleted: z.boolean(),
          comments: z.boolean(),
          projectUpdates: z.boolean(),
          memberJoined: z.boolean(),
        })
        .optional(),
    });
    const input = schema.parse(req.body);
    const updated = await repo.updateUser(req.auth!.userId, input);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update profile.');
  }
});

// Serve uploaded attachments safely with path containment verification
router.get('/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  const resolved = path.resolve(UPLOAD_DIR, safeName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.sendFile(resolved);
});

// All routes below require valid JWT authentication
router.use(requireAuth);

// ==========================================
// WORKSPACE SNAPSHOT
// ==========================================
router.get('/workspace', async (req: AuthenticatedRequest, res) => {
  try {
    const { organizationId, userId } = req.auth!;
    const [
      organization,
      members,
      projects,
      tasks,
      comments,
      notifications,
      activities,
      decisions,
      invitations,
    ] = await Promise.all([
      repo.getOrganization(organizationId),
      repo.listOrgMembers(organizationId),
      repo.listProjects(organizationId),
      repo.listTasks(organizationId),
      repo.listComments(organizationId),
      repo.listNotifications(organizationId, userId),
      repo.listActivities(organizationId),
      repo.listDecisions(organizationId),
      repo.listInvitations(organizationId),
    ]);

    if (!organization) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }

    res.json({
      organization,
      members,
      projects,
      tasks,
      comments,
      notifications,
      activities,
      decisions,
      templates: DEFAULT_PROJECT_TEMPLATES,
      invitations,
      storageMode: getStorageMode(),
    });
  } catch (err) {
    handleError(res, err, 'Failed to load workspace.');
  }
});

// ==========================================
// ORGANIZATION & MEMBERS
// ==========================================
router.patch('/organization', authorize('Admin'), async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      industry: z.string().trim().max(100).optional(),
      description: z.string().max(1000).optional(),
      website: z.string().max(200).optional(),
      timezone: z.string().max(80).optional(),
    });
    const input = schema.parse(req.body);
    if (input.website && !isValidHttpUrl(input.website)) {
      res.status(400).json({ error: 'Website URL must start with http:// or https://.' });
      return;
    }
    const updated = await repo.updateOrganization(req.auth!.organizationId, input);
    if (!updated) {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'organization',
      updated.id,
      'updated',
      `Updated organization profile for ${updated.name}`
    );
    res.json({ organization: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update organization.');
  }
});

router.post('/members/invite', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      email: z.string().trim().email().max(150),
      role: z.enum(['Admin', 'Project Manager', 'Team Member']).default('Team Member'),
      name: z.string().trim().min(2).max(100).optional(),
      jobTitle: z.string().trim().max(100).optional(),
    });
    const input = schema.parse(req.body);
    if (input.role === 'Admin' && req.auth!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Organization Admins can invite another Admin.' });
      return;
    }

    const invitation = await repo.createInvitation({
      id: generateId('inv'),
      organizationId: req.auth!.organizationId,
      email: input.email.toLowerCase(),
      role: input.role,
      invitedById: req.auth!.userId,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    });

    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'member',
      invitation.id,
      'invited',
      `Invited ${invitation.email} as ${invitation.role}`
    );

    res.status(201).json({ invitation });
  } catch (err) {
    handleError(res, err, 'Failed to create invitation.');
  }
});

router.patch('/members/:memberId/role', authorize('Admin'), async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({ role: z.enum(['Admin', 'Project Manager', 'Team Member']) });
    const { role } = schema.parse(req.body);
    const target = await repo.findUserById(req.params.memberId);
    if (!target || target.organizationId !== req.auth!.organizationId) {
      res.status(404).json({ error: 'Member not found in your organization.' });
      return;
    }
    const updated = await repo.updateUser(target.id, { role: role as UserRole });
    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'member',
      target.id,
      'role_changed',
      `Updated ${target.name}'s role to ${role}`
    );
    emitOrgEvent(req.auth!.organizationId, 'member:updated', updated);
    res.json({ member: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update member role.');
  }
});

router.delete('/members/:memberId', authorize('Admin'), async (req: AuthenticatedRequest, res) => {
  try {
    const targetId = req.params.memberId;
    if (targetId === req.auth!.userId) {
      res.status(400).json({ error: 'You cannot remove your own account.' });
      return;
    }
    const removed = await repo.deleteUserFromOrg(targetId, req.auth!.organizationId);
    if (!removed) {
      res.status(404).json({ error: 'Member not found.' });
      return;
    }
    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'member',
      targetId,
      'removed',
      'Removed a member from the organization'
    );
    emitOrgEvent(req.auth!.organizationId, 'member:removed', { id: targetId });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to remove member.');
  }
});

// ==========================================
// PROJECTS
// ==========================================
router.get('/projects', async (req: AuthenticatedRequest, res) => {
  try {
    const projects = await repo.listProjects(req.auth!.organizationId);
    res.json({ projects });
  } catch (err) {
    handleError(res, err, 'Failed to fetch projects.');
  }
});

router.post('/projects', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const input = projectCreateSchema.parse(req.body);
    const { organizationId, userId } = req.auth!;
    const existing = await repo.listProjects(organizationId);
    const code = `NX-${String(existing.length + 1).padStart(2, '0')}`;
    const now = new Date().toISOString();

    const memberSet = new Set<string>([userId, input.managerId || userId, ...input.memberIds]);

    const project = await repo.createProject({
      id: generateId('prj'),
      organizationId,
      code,
      title: input.title,
      description: input.description,
      startDate: input.startDate,
      dueDate: input.dueDate,
      priority: input.priority,
      status: input.status,
      managerId: input.managerId || userId,
      memberIds: Array.from(memberSet),
      progress: input.status === 'Completed' ? 100 : 0,
      category: input.category,
      budget: input.budget,
      createdAt: now,
      updatedAt: now,
    });

    await recordActivity(
      organizationId,
      userId,
      'project',
      project.id,
      'created',
      `Created project ${project.code}: ${project.title}`
    );
    emitOrgEvent(organizationId, 'project:created', project);
    res.status(201).json({ project });
  } catch (err) {
    handleError(res, err, 'Failed to create project.');
  }
});

router.post(
  '/projects/from-template/:templateId',
  authorize('Admin', 'Project Manager'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === req.params.templateId);
      if (!tpl) {
        res.status(404).json({ error: 'Template not found.' });
        return;
      }

      const schema = z.object({
        title: z.string().trim().min(2).max(160).optional(),
        startDate: z.string().optional(),
      });
      const body = schema.parse(req.body || {});
      const { organizationId, userId } = req.auth!;
      const start = body.startDate ? new Date(body.startDate) : new Date();
      const due = new Date(start.getTime() + tpl.durationDays * 86_400_000);
      const existingProjects = await repo.listProjects(organizationId);
      const existingTasks = await repo.listTasks(organizationId);
      const now = new Date().toISOString();

      const project = await repo.createProject({
        id: generateId('prj'),
        organizationId,
        code: `NX-${String(existingProjects.length + 1).padStart(2, '0')}`,
        title: body.title || tpl.name,
        description: tpl.description,
        startDate: start.toISOString(),
        dueDate: due.toISOString(),
        priority: tpl.recommendedPriority,
        status: 'Active',
        managerId: userId,
        memberIds: [userId],
        progress: 0,
        category: tpl.category,
        createdAt: now,
        updatedAt: now,
      });

      const createdTasks: Task[] = [];
      for (let idx = 0; idx < tpl.tasks.length; idx += 1) {
        const taskSpec = tpl.tasks[idx];
        const tStart = new Date(start.getTime() + taskSpec.offsetDaysStart * 86_400_000);
        const tDue = new Date(start.getTime() + taskSpec.offsetDaysDue * 86_400_000);
        const created = await repo.createTask({
          id: generateId('tsk'),
          organizationId,
          projectId: project.id,
          code: `NX-${existingTasks.length + idx + 101}`,
          title: taskSpec.title,
          description: taskSpec.description,
          status: 'To Do',
          priority: taskSpec.priority,
          assigneeId: userId,
          reporterId: userId,
          startDate: tStart.toISOString(),
          dueDate: tDue.toISOString(),
          labels: taskSpec.labels,
          subtasks: taskSpec.subtasks.map((st, sIdx) => ({
            id: generateId(`st${sIdx}`),
            title: st,
            completed: false,
          })),
          dependencyIds: [],
          attachments: [],
          estimatedHours: 8,
          createdAt: now,
          updatedAt: now,
        });
        createdTasks.push(created);
      }

      await recordActivity(
        organizationId,
        userId,
        'project',
        project.id,
        'created_from_template',
        `Created ${project.title} from template "${tpl.name}" with ${createdTasks.length} tasks`
      );
      emitOrgEvent(organizationId, 'project:created', project);
      res.status(201).json({ project, tasks: createdTasks });
    } catch (err) {
      handleError(res, err, 'Failed to create project from template.');
    }
  }
);

router.patch('/projects/:id', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const patch = projectCreateSchema.partial().parse(req.body);
    const updated = await repo.updateProject(req.params.id, req.auth!.organizationId, patch);
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'project',
      updated.id,
      'updated',
      `Updated project ${updated.code}: ${updated.title}`
    );
    emitOrgEvent(req.auth!.organizationId, 'project:updated', updated);
    res.json({ project: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update project.');
  }
});

router.delete('/projects/:id', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const deleted = await repo.deleteProject(req.params.id, req.auth!.organizationId);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'project',
      req.params.id,
      'deleted',
      'Deleted a project and its tasks'
    );
    emitOrgEvent(req.auth!.organizationId, 'project:deleted', { id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete project.');
  }
});

// ==========================================
// TASKS & KANBAN
// ==========================================
router.get('/tasks', async (req: AuthenticatedRequest, res) => {
  try {
    const tasks = await repo.listTasks(req.auth!.organizationId);
    res.json({ tasks });
  } catch (err) {
    handleError(res, err, 'Failed to fetch tasks.');
  }
});

router.post('/tasks', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const input = taskCreateSchema.parse(req.body);
    const { organizationId, userId } = req.auth!;
    const project = await repo.getProject(input.projectId, organizationId);
    if (!project) {
      res.status(404).json({ error: 'Target project not found.' });
      return;
    }
    const existingTasks = await repo.listTasks(organizationId);
    const now = new Date().toISOString();

    const task = await repo.createTask({
      id: generateId('tsk'),
      organizationId,
      projectId: input.projectId,
      code: `${project.code.split('-')[0]}-${existingTasks.length + 101}`,
      title: input.title,
      description: input.description,
      status: input.status,
      priority: input.priority,
      assigneeId: input.assigneeId || userId,
      reporterId: userId,
      startDate: input.startDate || now,
      dueDate: input.dueDate,
      labels: input.labels,
      subtasks: input.subtasks.map((st, idx) => ({
        id: st.id || generateId(`st${idx}`),
        title: st.title,
        completed: st.completed,
      })),
      dependencyIds: input.dependencyIds,
      attachments: [],
      estimatedHours: input.estimatedHours,
      createdAt: now,
      updatedAt: now,
    });

    await handleTaskLifecycleAutomation(organizationId, userId, null, task);
    await recordActivity(
      organizationId,
      userId,
      'task',
      task.id,
      'created',
      `Created task ${task.code}: ${task.title}`
    );
    emitOrgEvent(organizationId, 'task:created', task);
    res.status(201).json({ task });
  } catch (err) {
    handleError(res, err, 'Failed to create task.');
  }
});

router.patch('/tasks/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { organizationId, userId, role } = req.auth!;
    const existing = await repo.getTask(req.params.id, organizationId);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const patch = taskCreateSchema.partial().parse(req.body);

    // Team Members may update status and subtasks on assigned tasks only
    if (role === 'Team Member') {
      if (existing.assigneeId !== userId) {
        res.status(403).json({ error: 'Team Members can only update tasks assigned to them.' });
        return;
      }
      const allowedKeys = new Set(['status', 'subtasks']);
      for (const key of Object.keys(patch)) {
        if (!allowedKeys.has(key)) {
          res.status(403).json({ error: 'Only Admins or Project Managers can modify task scope or assignments.' });
          return;
        }
      }
    }

    // Dependency guard: prevent marking In Review / Completed while predecessor is incomplete
    if (patch.status && (patch.status === 'Completed' || patch.status === 'In Review')) {
      const allTasks = await repo.listTasks(organizationId);
      const nextDepIds = patch.dependencyIds ?? existing.dependencyIds;
      const blockers = isTaskBlocked({ ...existing, dependencyIds: nextDepIds }, allTasks);
      if (blockers.length > 0) {
        res.status(409).json({
          error: `Blocked by incomplete predecessor${blockers.length > 1 ? 's' : ''}: ${blockers
            .map((b) => b.code)
            .join(', ')}. Complete them first.`,
        });
        return;
      }
    }

    const { subtasks: rawSubtasks, ...restPatch } = patch;
    const normalizedSubtasks = rawSubtasks
      ? rawSubtasks.map((st, idx) => ({
          id: st.id || generateId(`st${idx}`),
          title: st.title,
          completed: st.completed,
        }))
      : undefined;

    const updated = await repo.updateTask(req.params.id, organizationId, {
      ...restPatch,
      ...(normalizedSubtasks ? { subtasks: normalizedSubtasks } : {}),
    });

    if (!updated) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    await handleTaskLifecycleAutomation(organizationId, userId, existing, updated);
    if (patch.status && patch.status !== existing.status) {
      await recordActivity(
        organizationId,
        userId,
        'task',
        updated.id,
        'moved',
        `Moved ${updated.code} to ${updated.status}`
      );
    }
    emitOrgEvent(organizationId, 'task:updated', updated);
    res.json({ task: updated });
  } catch (err) {
    handleError(res, err, 'Failed to update task.');
  }
});

router.delete('/tasks/:id', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const existing = await repo.getTask(req.params.id, req.auth!.organizationId);
    if (!existing) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    await repo.deleteTask(req.params.id, req.auth!.organizationId);
    await syncProjectProgress(req.auth!.organizationId, existing.projectId);
    await recordActivity(
      req.auth!.organizationId,
      req.auth!.userId,
      'task',
      existing.id,
      'deleted',
      `Deleted task ${existing.code}: ${existing.title}`
    );
    emitOrgEvent(req.auth!.organizationId, 'task:deleted', { id: existing.id });
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete task.');
  }
});

router.post('/tasks/:id/attachments', upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    const { organizationId, userId } = req.auth!;
    const task = await repo.getTask(req.params.id, organizationId);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a file to upload.' });
      return;
    }
    const attachment = {
      id: generateId('att'),
      taskId: task.id,
      organizationId,
      name: path.basename(req.file.originalname).slice(0, 120),
      url: `/api/uploads/${encodeURIComponent(req.file.filename)}`,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      uploadedById: userId,
      createdAt: new Date().toISOString(),
    };
    const updated = await repo.updateTask(task.id, organizationId, {
      attachments: [...(task.attachments || []), attachment],
    });
    emitOrgEvent(organizationId, 'task:updated', updated);
    res.status(201).json({ attachment, task: updated });
  } catch (err) {
    handleError(res, err, 'Failed to upload attachment.');
  }
});

// ==========================================
// COMMENTS
// ==========================================
router.post('/comments', async (req: AuthenticatedRequest, res) => {
  try {
    const input = commentCreateSchema.parse(req.body);
    const { organizationId, userId } = req.auth!;
    const members = await repo.listOrgMembers(organizationId);
    const mentions = members
      .filter((m) => input.content.toLowerCase().includes(`@${m.name.toLowerCase()}`))
      .map((m) => m.id);

    const comment = await repo.createComment({
      id: generateId('cmt'),
      organizationId,
      taskId: input.taskId,
      projectId: input.projectId,
      authorId: userId,
      content: input.content,
      mentions,
      createdAt: new Date().toISOString(),
    });

    const author = members.find((m) => m.id === userId);
    const recipients = new Set<string>(mentions);
    if (input.taskId) {
      const task = await repo.getTask(input.taskId, organizationId);
      if (task && task.assigneeId !== userId) recipients.add(task.assigneeId);
      if (task) {
        await recordActivity(
          organizationId,
          userId,
          'task',
          task.id,
          'commented',
          `Commented on ${task.code}`
        );
      }
    }

    for (const uid of recipients) {
      if (uid === userId) continue;
      await notifyUser(
        organizationId,
        uid,
        'comment',
        'New comment on your task',
        `${author?.name || 'A teammate'}: "${input.content.slice(0, 90)}"`,
        '/tasks'
      );
    }

    emitOrgEvent(organizationId, 'comment:created', comment);
    res.status(201).json({ comment });
  } catch (err) {
    handleError(res, err, 'Failed to post comment.');
  }
});

// ==========================================
// DECISIONS
// ==========================================
router.get('/decisions', async (req: AuthenticatedRequest, res) => {
  try {
    const decisions = await repo.listDecisions(req.auth!.organizationId);
    res.json({ decisions });
  } catch (err) {
    handleError(res, err, 'Failed to load decisions.');
  }
});

router.post('/decisions', async (req: AuthenticatedRequest, res) => {
  try {
    const input = decisionCreateSchema.parse(req.body);
    const { organizationId, userId } = req.auth!;
    const decision = await repo.createDecision({
      id: generateId('dec'),
      organizationId,
      projectId: input.projectId,
      title: input.title,
      problem: input.problem,
      solution: input.solution,
      reasoning: input.reasoning,
      decidedById: userId,
      decidedAt: input.decidedAt || new Date().toISOString(),
      impact: input.impact,
      createdAt: new Date().toISOString(),
    });
    await recordActivity(
      organizationId,
      userId,
      'decision',
      decision.id,
      'recorded',
      `Recorded decision: ${decision.title}`
    );
    emitOrgEvent(organizationId, 'decision:created', decision);
    res.status(201).json({ decision });
  } catch (err) {
    handleError(res, err, 'Failed to save decision.');
  }
});

router.delete('/decisions/:id', authorize('Admin', 'Project Manager'), async (req: AuthenticatedRequest, res) => {
  try {
    const ok = await repo.deleteDecision(req.params.id, req.auth!.organizationId);
    if (!ok) {
      res.status(404).json({ error: 'Decision not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to delete decision.');
  }
});

// ==========================================
// NOTIFICATIONS & ANALYTICS & AUTOMATION
// ==========================================
router.get('/notifications', async (req: AuthenticatedRequest, res) => {
  try {
    const notifications = await repo.listNotifications(req.auth!.organizationId, req.auth!.userId);
    res.json({ notifications });
  } catch (err) {
    handleError(res, err, 'Failed to load notifications.');
  }
});

router.patch('/notifications/:id/read', async (req: AuthenticatedRequest, res) => {
  try {
    const updated = await repo.markNotificationRead(
      req.params.id,
      req.auth!.organizationId,
      req.auth!.userId
    );
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: updated });
  } catch (err) {
    handleError(res, err, 'Failed to mark notification read.');
  }
});

router.post('/notifications/read-all', async (req: AuthenticatedRequest, res) => {
  try {
    await repo.markAllNotificationsRead(req.auth!.organizationId, req.auth!.userId);
    res.json({ ok: true });
  } catch (err) {
    handleError(res, err, 'Failed to update notifications.');
  }
});

router.get('/analytics/summary', async (req: AuthenticatedRequest, res) => {
  try {
    const { organizationId } = req.auth!;
    const [projects, tasks, members] = await Promise.all([
      repo.listProjects(organizationId),
      repo.listTasks(organizationId),
      repo.listOrgMembers(organizationId),
    ]);
    const stats = computeDashboardStats(projects, tasks, members);
    const workloads = computeMemberWorkloads(members, tasks);
    const risks = tasks
      .map((task) => ({ taskId: task.id, code: task.code, title: task.title, ...evaluateTaskRisk(task, tasks, workloads) }))
      .filter((r) => r.level !== 'Low')
      .sort((a, b) => b.score - a.score);

    res.json({ stats, workloads, risks });
  } catch (err) {
    handleError(res, err, 'Failed to compute analytics.');
  }
});

router.post(
  '/automations/deadline-check',
  authorize('Admin', 'Project Manager'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const result = await runDeadlineAutomation(req.auth!.organizationId);
      res.json(result);
    } catch (err) {
      handleError(res, err, 'Automation run failed.');
    }
  }
);

export default router;
