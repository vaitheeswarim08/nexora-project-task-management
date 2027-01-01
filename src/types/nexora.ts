export type UserRole = 'Admin' | 'Project Manager' | 'Team Member';

export type ProjectStatus = 'Planning' | 'Active' | 'On Hold' | 'Completed' | 'Cancelled';

export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Completed';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export interface NotificationPrefs {
  taskAssigned: boolean;
  deadlineChanged: boolean;
  taskCompleted: boolean;
  comments: boolean;
  projectUpdates: boolean;
  memberJoined: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle: string;
  department: string;
  organizationId: string;
  avatarUrl?: string;
  bio?: string;
  notificationPrefs: NotificationPrefs;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  industry: string;
  description: string;
  website: string;
  ownerId: string;
  timezone: string;
  createdAt: string;
}

export interface Project {
  id: string;
  organizationId: string;
  code: string;
  title: string;
  description: string;
  startDate: string;
  dueDate: string;
  priority: PriorityLevel;
  status: ProjectStatus;
  managerId: string;
  memberIds: string[];
  progress: number;
  category: string;
  budget?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskAttachment {
  id: string;
  taskId: string;
  organizationId: string;
  name: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: string;
}

export interface Task {
  id: string;
  organizationId: string;
  projectId: string;
  code: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: PriorityLevel;
  assigneeId: string;
  reporterId: string;
  startDate: string;
  dueDate: string;
  labels: string[];
  subtasks: Subtask[];
  dependencyIds: string[];
  attachments: TaskAttachment[];
  estimatedHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  organizationId: string;
  taskId?: string;
  projectId?: string;
  authorId: string;
  content: string;
  mentions: string[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  organizationId: string;
  userId: string;
  type:
    | 'task_assigned'
    | 'deadline_changed'
    | 'task_completed'
    | 'comment'
    | 'project_updated'
    | 'member_joined'
    | 'risk_alert';
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  organizationId: string;
  actorId: string;
  entityType: 'project' | 'task' | 'member' | 'decision' | 'organization';
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface Decision {
  id: string;
  organizationId: string;
  projectId: string;
  title: string;
  problem: string;
  solution: string;
  reasoning: string;
  decidedById: string;
  decidedAt: string;
  impact: 'Low' | 'Medium' | 'High';
  createdAt: string;
}

export interface ProjectTemplateTask {
  title: string;
  description: string;
  priority: PriorityLevel;
  offsetDaysStart: number;
  offsetDaysDue: number;
  labels: string[];
  subtasks: string[];
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  durationDays: number;
  recommendedPriority: PriorityLevel;
  tasks: ProjectTemplateTask[];
}

export interface Invitation {
  id: string;
  organizationId: string;
  email: string;
  role: UserRole;
  invitedById: string;
  status: 'Pending' | 'Accepted' | 'Revoked';
  createdAt: string;
}

export interface TaskRisk {
  level: RiskLevel;
  score: number;
  reasons: string[];
  isOverdue: boolean;
  isDueSoon: boolean;
  isBlocked: boolean;
  assigneeOverloaded: boolean;
}

export interface MemberWorkload {
  userId: string;
  name: string;
  role: UserRole;
  jobTitle: string;
  avatarUrl?: string;
  assigned: number;
  completed: number;
  pending: number;
  overdue: number;
  estimatedPendingHours: number;
  status: 'Available' | 'Balanced' | 'Heavy' | 'Overloaded';
}

export interface WorkspaceSnapshot {
  organization: Organization;
  members: User[];
  projects: Project[];
  tasks: Task[];
  comments: Comment[];
  notifications: NotificationItem[];
  activities: ActivityLog[];
  decisions: Decision[];
  templates: ProjectTemplate[];
  invitations: Invitation[];
}

export interface AuthState {
  token: string | null;
  user: User | null;
  organization: Organization | null;
  isDemo: boolean;
  storageMode: 'mongodb' | 'local-file' | 'demo';
}
