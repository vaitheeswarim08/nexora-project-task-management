import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  ActivityLog,
  Comment,
  Decision,
  Invitation,
  NotificationItem,
  Organization,
  Project,
  Task,
  User,
} from '../../src/types/nexora.ts';
import { getStorageMode } from '../config/db.ts';
import {
  ActivityLogModel,
  CommentModel,
  DecisionModel,
  InvitationModel,
  NotificationModel,
  OrganizationModel,
  ProjectModel,
  TaskModel,
  UserModel,
} from '../models/index.ts';

export interface StoredUser extends User {
  passwordHash: string;
}

interface LocalDatabase {
  users: StoredUser[];
  organizations: Organization[];
  projects: Project[];
  tasks: Task[];
  comments: Comment[];
  notifications: NotificationItem[];
  activities: ActivityLog[];
  decisions: Decision[];
  invitations: Invitation[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'nexora-store.json');

const emptyDb = (): LocalDatabase => ({
  users: [],
  organizations: [],
  projects: [],
  tasks: [],
  comments: [],
  notifications: [],
  activities: [],
  decisions: [],
  invitations: [],
});

let memoryCache: LocalDatabase | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readLocalDb(): LocalDatabase {
  if (memoryCache) return memoryCache;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
      memoryCache = {
        ...emptyDb(),
        ...parsed,
      };
      return memoryCache;
    }
  } catch (err) {
    console.warn('[NEXORA] Could not read local store; initializing fresh store.', err);
  }
  memoryCache = emptyDb();
  return memoryCache;
}

function writeLocalDb(db: LocalDatabase): void {
  memoryCache = db;
  try {
    ensureDir();
    const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.warn('[NEXORA] Failed to persist local store to disk:', err);
  }
}

function stripHash(user: StoredUser): User {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

function cleanMongoDoc<T>(doc: unknown): T {
  const obj =
    doc && typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === 'function'
      ? (doc as { toObject: () => Record<string, unknown> }).toObject()
      : (doc as Record<string, unknown>);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _id, __v, ...rest } = obj;
  return rest as T;
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

export const repo = {
  // USERS
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.toLowerCase().trim();
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? cleanMongoDoc<StoredUser>(doc) : null;
    }
    const db = readLocalDb();
    return db.users.find((u) => u.email === normalized) || null;
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.findOne({ id }).lean();
      return doc ? cleanMongoDoc<StoredUser>(doc) : null;
    }
    const db = readLocalDb();
    return db.users.find((u) => u.id === id) || null;
  },

  async createUser(user: StoredUser): Promise<User> {
    if (getStorageMode() === 'mongodb') {
      const created = await UserModel.create(user);
      return stripHash(cleanMongoDoc<StoredUser>(created));
    }
    const db = readLocalDb();
    db.users.push(user);
    writeLocalDb(db);
    return stripHash(user);
  },

  async updateUser(id: string, patch: Partial<StoredUser>): Promise<User | null> {
    if (getStorageMode() === 'mongodb') {
      const updated = await UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return updated ? stripHash(cleanMongoDoc<StoredUser>(updated)) : null;
    }
    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    db.users[idx] = { ...db.users[idx], ...patch };
    writeLocalDb(db);
    return stripHash(db.users[idx]);
  },

  async deleteUserFromOrg(id: string, organizationId: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const result = await UserModel.deleteOne({ id, organizationId });
      return result.deletedCount === 1;
    }
    const db = readLocalDb();
    const before = db.users.length;
    db.users = db.users.filter((u) => !(u.id === id && u.organizationId === organizationId));
    if (db.users.length !== before) {
      writeLocalDb(db);
      return true;
    }
    return false;
  },

  async listOrgMembers(organizationId: string): Promise<User[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await UserModel.find({ organizationId }).lean();
      return docs.map((d) => stripHash(cleanMongoDoc<StoredUser>(d)));
    }
    const db = readLocalDb();
    return db.users.filter((u) => u.organizationId === organizationId).map(stripHash);
  },

  // ORGANIZATIONS
  async getOrganization(id: string): Promise<Organization | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await OrganizationModel.findOne({ id }).lean();
      return doc ? cleanMongoDoc<Organization>(doc) : null;
    }
    return readLocalDb().organizations.find((o) => o.id === id) || null;
  },

  async createOrganization(org: Organization): Promise<Organization> {
    if (getStorageMode() === 'mongodb') {
      const created = await OrganizationModel.create(org);
      return cleanMongoDoc<Organization>(created);
    }
    const db = readLocalDb();
    db.organizations.push(org);
    writeLocalDb(db);
    return org;
  },

  async updateOrganization(id: string, patch: Partial<Organization>): Promise<Organization | null> {
    if (getStorageMode() === 'mongodb') {
      const updated = await OrganizationModel.findOneAndUpdate(
        { id },
        { $set: patch },
        { new: true }
      ).lean();
      return updated ? cleanMongoDoc<Organization>(updated) : null;
    }
    const db = readLocalDb();
    const idx = db.organizations.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    db.organizations[idx] = { ...db.organizations[idx], ...patch };
    writeLocalDb(db);
    return db.organizations[idx];
  },

  // PROJECTS
  async listProjects(organizationId: string): Promise<Project[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await ProjectModel.find({ organizationId }).sort({ createdAt: -1 }).lean();
      return docs.map((d) => cleanMongoDoc<Project>(d));
    }
    return readLocalDb()
      .projects.filter((p) => p.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getProject(id: string, organizationId: string): Promise<Project | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ProjectModel.findOne({ id, organizationId }).lean();
      return doc ? cleanMongoDoc<Project>(doc) : null;
    }
    return (
      readLocalDb().projects.find((p) => p.id === id && p.organizationId === organizationId) || null
    );
  },

  async createProject(project: Project): Promise<Project> {
    if (getStorageMode() === 'mongodb') {
      const created = await ProjectModel.create(project);
      return cleanMongoDoc<Project>(created);
    }
    const db = readLocalDb();
    db.projects.unshift(project);
    writeLocalDb(db);
    return project;
  },

  async updateProject(
    id: string,
    organizationId: string,
    patch: Partial<Project>
  ): Promise<Project | null> {
    const nextPatch = { ...patch, updatedAt: new Date().toISOString() };
    if (getStorageMode() === 'mongodb') {
      const updated = await ProjectModel.findOneAndUpdate(
        { id, organizationId },
        { $set: nextPatch },
        { new: true }
      ).lean();
      return updated ? cleanMongoDoc<Project>(updated) : null;
    }
    const db = readLocalDb();
    const idx = db.projects.findIndex((p) => p.id === id && p.organizationId === organizationId);
    if (idx === -1) return null;
    db.projects[idx] = { ...db.projects[idx], ...nextPatch };
    writeLocalDb(db);
    return db.projects[idx];
  },

  async deleteProject(id: string, organizationId: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const result = await ProjectModel.deleteOne({ id, organizationId });
      if (result.deletedCount === 1) {
        await TaskModel.deleteMany({ projectId: id, organizationId });
        return true;
      }
      return false;
    }
    const db = readLocalDb();
    const before = db.projects.length;
    db.projects = db.projects.filter((p) => !(p.id === id && p.organizationId === organizationId));
    if (db.projects.length !== before) {
      db.tasks = db.tasks.filter((t) => !(t.projectId === id && t.organizationId === organizationId));
      writeLocalDb(db);
      return true;
    }
    return false;
  },

  // TASKS
  async listTasks(organizationId: string): Promise<Task[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await TaskModel.find({ organizationId }).sort({ createdAt: -1 }).lean();
      return docs.map((d) => cleanMongoDoc<Task>(d));
    }
    return readLocalDb()
      .tasks.filter((t) => t.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getTask(id: string, organizationId: string): Promise<Task | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await TaskModel.findOne({ id, organizationId }).lean();
      return doc ? cleanMongoDoc<Task>(doc) : null;
    }
    return (
      readLocalDb().tasks.find((t) => t.id === id && t.organizationId === organizationId) || null
    );
  },

  async createTask(task: Task): Promise<Task> {
    if (getStorageMode() === 'mongodb') {
      const created = await TaskModel.create(task);
      return cleanMongoDoc<Task>(created);
    }
    const db = readLocalDb();
    db.tasks.unshift(task);
    writeLocalDb(db);
    return task;
  },

  async updateTask(
    id: string,
    organizationId: string,
    patch: Partial<Task>
  ): Promise<Task | null> {
    const nextPatch = { ...patch, updatedAt: new Date().toISOString() };
    if (getStorageMode() === 'mongodb') {
      const updated = await TaskModel.findOneAndUpdate(
        { id, organizationId },
        { $set: nextPatch },
        { new: true }
      ).lean();
      return updated ? cleanMongoDoc<Task>(updated) : null;
    }
    const db = readLocalDb();
    const idx = db.tasks.findIndex((t) => t.id === id && t.organizationId === organizationId);
    if (idx === -1) return null;
    db.tasks[idx] = { ...db.tasks[idx], ...nextPatch };
    writeLocalDb(db);
    return db.tasks[idx];
  },

  async deleteTask(id: string, organizationId: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const result = await TaskModel.deleteOne({ id, organizationId });
      return result.deletedCount === 1;
    }
    const db = readLocalDb();
    const before = db.tasks.length;
    db.tasks = db.tasks.filter((t) => !(t.id === id && t.organizationId === organizationId));
    if (db.tasks.length !== before) {
      writeLocalDb(db);
      return true;
    }
    return false;
  },

  // COMMENTS
  async listComments(organizationId: string): Promise<Comment[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await CommentModel.find({ organizationId }).sort({ createdAt: 1 }).lean();
      return docs.map((d) => cleanMongoDoc<Comment>(d));
    }
    return readLocalDb()
      .comments.filter((c) => c.organizationId === organizationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async createComment(comment: Comment): Promise<Comment> {
    if (getStorageMode() === 'mongodb') {
      const created = await CommentModel.create(comment);
      return cleanMongoDoc<Comment>(created);
    }
    const db = readLocalDb();
    db.comments.push(comment);
    writeLocalDb(db);
    return comment;
  },

  // NOTIFICATIONS
  async listNotifications(organizationId: string, userId: string): Promise<NotificationItem[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await NotificationModel.find({ organizationId, userId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      return docs.map((d) => cleanMongoDoc<NotificationItem>(d));
    }
    return readLocalDb()
      .notifications.filter((n) => n.organizationId === organizationId && n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100);
  },

  async createNotification(notification: NotificationItem): Promise<NotificationItem> {
    if (getStorageMode() === 'mongodb') {
      const created = await NotificationModel.create(notification);
      return cleanMongoDoc<NotificationItem>(created);
    }
    const db = readLocalDb();
    db.notifications.unshift(notification);
    writeLocalDb(db);
    return notification;
  },

  async markNotificationRead(
    id: string,
    organizationId: string,
    userId: string
  ): Promise<NotificationItem | null> {
    if (getStorageMode() === 'mongodb') {
      const updated = await NotificationModel.findOneAndUpdate(
        { id, organizationId, userId },
        { $set: { read: true } },
        { new: true }
      ).lean();
      return updated ? cleanMongoDoc<NotificationItem>(updated) : null;
    }
    const db = readLocalDb();
    const idx = db.notifications.findIndex(
      (n) => n.id === id && n.organizationId === organizationId && n.userId === userId
    );
    if (idx === -1) return null;
    db.notifications[idx] = { ...db.notifications[idx], read: true };
    writeLocalDb(db);
    return db.notifications[idx];
  },

  async markAllNotificationsRead(organizationId: string, userId: string): Promise<void> {
    if (getStorageMode() === 'mongodb') {
      await NotificationModel.updateMany({ organizationId, userId }, { $set: { read: true } });
      return;
    }
    const db = readLocalDb();
    db.notifications = db.notifications.map((n) =>
      n.organizationId === organizationId && n.userId === userId ? { ...n, read: true } : n
    );
    writeLocalDb(db);
  },

  // ACTIVITY LOGS
  async listActivities(organizationId: string): Promise<ActivityLog[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await ActivityLogModel.find({ organizationId })
        .sort({ createdAt: -1 })
        .limit(80)
        .lean();
      return docs.map((d) => cleanMongoDoc<ActivityLog>(d));
    }
    return readLocalDb()
      .activities.filter((a) => a.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 80);
  },

  async createActivity(activity: ActivityLog): Promise<ActivityLog> {
    if (getStorageMode() === 'mongodb') {
      const created = await ActivityLogModel.create(activity);
      return cleanMongoDoc<ActivityLog>(created);
    }
    const db = readLocalDb();
    db.activities.unshift(activity);
    db.activities = db.activities.slice(0, 200);
    writeLocalDb(db);
    return activity;
  },

  // DECISIONS
  async listDecisions(organizationId: string): Promise<Decision[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await DecisionModel.find({ organizationId }).sort({ decidedAt: -1 }).lean();
      return docs.map((d) => cleanMongoDoc<Decision>(d));
    }
    return readLocalDb()
      .decisions.filter((d) => d.organizationId === organizationId)
      .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));
  },

  async createDecision(decision: Decision): Promise<Decision> {
    if (getStorageMode() === 'mongodb') {
      const created = await DecisionModel.create(decision);
      return cleanMongoDoc<Decision>(created);
    }
    const db = readLocalDb();
    db.decisions.unshift(decision);
    writeLocalDb(db);
    return decision;
  },

  async deleteDecision(id: string, organizationId: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      const result = await DecisionModel.deleteOne({ id, organizationId });
      return result.deletedCount === 1;
    }
    const db = readLocalDb();
    const before = db.decisions.length;
    db.decisions = db.decisions.filter((d) => !(d.id === id && d.organizationId === organizationId));
    if (db.decisions.length !== before) {
      writeLocalDb(db);
      return true;
    }
    return false;
  },

  // INVITATIONS
  async listInvitations(organizationId: string): Promise<Invitation[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await InvitationModel.find({ organizationId }).sort({ createdAt: -1 }).lean();
      return docs.map((d) => cleanMongoDoc<Invitation>(d));
    }
    return readLocalDb()
      .invitations.filter((i) => i.organizationId === organizationId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createInvitation(invitation: Invitation): Promise<Invitation> {
    if (getStorageMode() === 'mongodb') {
      const created = await InvitationModel.create(invitation);
      return cleanMongoDoc<Invitation>(created);
    }
    const db = readLocalDb();
    db.invitations.unshift(invitation);
    writeLocalDb(db);
    return invitation;
  },

  async updateInvitation(
    id: string,
    organizationId: string,
    patch: Partial<Invitation>
  ): Promise<Invitation | null> {
    if (getStorageMode() === 'mongodb') {
      const updated = await InvitationModel.findOneAndUpdate(
        { id, organizationId },
        { $set: patch },
        { new: true }
      ).lean();
      return updated ? cleanMongoDoc<Invitation>(updated) : null;
    }
    const db = readLocalDb();
    const idx = db.invitations.findIndex((i) => i.id === id && i.organizationId === organizationId);
    if (idx === -1) return null;
    db.invitations[idx] = { ...db.invitations[idx], ...patch };
    writeLocalDb(db);
    return db.invitations[idx];
  },
};
