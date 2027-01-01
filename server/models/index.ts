import mongoose, { Schema } from 'mongoose';

const notificationPrefsSchema = new Schema(
  {
    taskAssigned: { type: Boolean, default: true },
    deadlineChanged: { type: Boolean, default: true },
    taskCompleted: { type: Boolean, default: true },
    comments: { type: Boolean, default: true },
    projectUpdates: { type: Boolean, default: true },
    memberJoined: { type: Boolean, default: true },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['Admin', 'Project Manager', 'Team Member'], default: 'Team Member' },
    jobTitle: { type: String, default: 'Team Member' },
    department: { type: String, default: 'General' },
    organizationId: { type: String, required: true, index: true },
    avatarUrl: { type: String, default: '' },
    bio: { type: String, default: '' },
    notificationPrefs: { type: notificationPrefsSchema, default: () => ({}) },
  },
  { timestamps: true }
);

const organizationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    industry: { type: String, default: 'Technology' },
    description: { type: String, default: '' },
    website: { type: String, default: '' },
    ownerId: { type: String, required: true },
    timezone: { type: String, default: 'UTC' },
  },
  { timestamps: true }
);

const projectSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    code: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    startDate: { type: String, required: true },
    dueDate: { type: String, required: true },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    status: {
      type: String,
      enum: ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'],
      default: 'Planning',
    },
    managerId: { type: String, required: true },
    memberIds: [{ type: String }],
    progress: { type: Number, default: 0, min: 0, max: 100 },
    category: { type: String, default: 'General' },
    budget: { type: String, default: '' },
  },
  { timestamps: true }
);

const subtaskSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const attachmentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    taskId: { type: String, required: true, index: true },
    organizationId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    mimeType: { type: String, default: 'application/octet-stream' },
    sizeBytes: { type: Number, default: 0 },
    uploadedById: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { timestamps: false }
);

const taskSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    code: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: {
      type: String,
      enum: ['To Do', 'In Progress', 'In Review', 'Completed'],
      default: 'To Do',
    },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    assigneeId: { type: String, required: true },
    reporterId: { type: String, required: true },
    startDate: { type: String, required: true },
    dueDate: { type: String, required: true },
    labels: [{ type: String }],
    subtasks: [subtaskSchema],
    dependencyIds: [{ type: String }],
    attachments: [attachmentSchema],
    estimatedHours: { type: Number, default: 4 },
  },
  { timestamps: true }
);

const commentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    taskId: { type: String, index: true },
    projectId: { type: String, index: true },
    authorId: { type: String, required: true },
    content: { type: String, required: true },
    mentions: [{ type: String }],
  },
  { timestamps: true }
);

const notificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: [
        'task_assigned',
        'deadline_changed',
        'task_completed',
        'comment',
        'project_updated',
        'member_joined',
        'risk_alert',
      ],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const invitationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ['Admin', 'Project Manager', 'Team Member'], default: 'Team Member' },
    invitedById: { type: String, required: true },
    status: { type: String, enum: ['Pending', 'Accepted', 'Revoked'], default: 'Pending' },
  },
  { timestamps: true }
);

const activityLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    actorId: { type: String, required: true },
    entityType: {
      type: String,
      enum: ['project', 'task', 'member', 'decision', 'organization'],
      required: true,
    },
    entityId: { type: String, required: true },
    action: { type: String, required: true },
    summary: { type: String, required: true },
  },
  { timestamps: true }
);

const decisionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    organizationId: { type: String, required: true, index: true },
    projectId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    problem: { type: String, required: true },
    solution: { type: String, required: true },
    reasoning: { type: String, default: '' },
    decidedById: { type: String, required: true },
    decidedAt: { type: String, required: true },
    impact: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  },
  { timestamps: true }
);

const projectTemplateSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    description: { type: String, default: '' },
    durationDays: { type: Number, default: 30 },
    recommendedPriority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    tasks: { type: Array, default: [] },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const OrganizationModel =
  mongoose.models.Organization || mongoose.model('Organization', organizationSchema);
export const ProjectModel = mongoose.models.Project || mongoose.model('Project', projectSchema);
export const TaskModel = mongoose.models.Task || mongoose.model('Task', taskSchema);
export const CommentModel = mongoose.models.Comment || mongoose.model('Comment', commentSchema);
export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
export const InvitationModel =
  mongoose.models.Invitation || mongoose.model('Invitation', invitationSchema);
export const AttachmentModel =
  mongoose.models.Attachment || mongoose.model('Attachment', attachmentSchema);
export const ActivityLogModel =
  mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);
export const DecisionModel = mongoose.models.Decision || mongoose.model('Decision', decisionSchema);
export const ProjectTemplateModel =
  mongoose.models.ProjectTemplate || mongoose.model('ProjectTemplate', projectTemplateSchema);
