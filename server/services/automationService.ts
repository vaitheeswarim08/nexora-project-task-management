import type { ActivityLog, NotificationItem, Project, Task } from '../../src/types/nexora.ts';
import { calculateProjectProgress, daysUntil } from '../../src/utils/risk.ts';
import { emitOrgEvent, emitUserEvent } from '../socket.ts';
import { generateId, repo } from './repository.ts';

export async function recordActivity(
  organizationId: string,
  actorId: string,
  entityType: ActivityLog['entityType'],
  entityId: string,
  action: string,
  summary: string
): Promise<ActivityLog> {
  const activity = await repo.createActivity({
    id: generateId('act'),
    organizationId,
    actorId,
    entityType,
    entityId,
    action,
    summary,
    createdAt: new Date().toISOString(),
  });
  emitOrgEvent(organizationId, 'activity:created', activity);
  return activity;
}

export async function notifyUser(
  organizationId: string,
  userId: string,
  type: NotificationItem['type'],
  title: string,
  message: string,
  link?: string
): Promise<NotificationItem> {
  const notification = await repo.createNotification({
    id: generateId('ntf'),
    organizationId,
    userId,
    type,
    title,
    message,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  });
  emitUserEvent(userId, 'notification:created', notification);
  return notification;
}

// Automation: recalculate and persist project progress whenever tasks change.
export async function syncProjectProgress(
  organizationId: string,
  projectId: string
): Promise<Project | null> {
  const allTasks = await repo.listTasks(organizationId);
  const progress = calculateProjectProgress(projectId, allTasks);
  const updated = await repo.updateProject(projectId, organizationId, { progress });
  if (updated) {
    emitOrgEvent(organizationId, 'project:updated', updated);
  }
  return updated;
}

// Automation: check approaching deadlines & overdue tasks and alert assignees/managers.
export async function runDeadlineAutomation(organizationId: string): Promise<{
  overdueCount: number;
  dueSoonCount: number;
  alertsCreated: number;
}> {
  const [tasks, projects, members] = await Promise.all([
    repo.listTasks(organizationId),
    repo.listProjects(organizationId),
    repo.listOrgMembers(organizationId),
  ]);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const managerIds = members
    .filter((m) => m.role === 'Admin' || m.role === 'Project Manager')
    .map((m) => m.id);

  let overdueCount = 0;
  let dueSoonCount = 0;
  let alertsCreated = 0;

  for (const task of tasks) {
    if (task.status === 'Completed') continue;
    const diff = daysUntil(task.dueDate);
    if (diff < 0) {
      overdueCount += 1;
      const project = projectMap.get(task.projectId);
      const targets = new Set<string>([task.assigneeId, project?.managerId || '', ...managerIds]);
      for (const uid of targets) {
        if (!uid) continue;
        await notifyUser(
          organizationId,
          uid,
          'risk_alert',
          `Overdue task: ${task.code}`,
          `"${task.title}" is overdue by ${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'}.`,
          '/tasks'
        );
        alertsCreated += 1;
      }
    } else if (diff <= 3) {
      dueSoonCount += 1;
      await notifyUser(
        organizationId,
        task.assigneeId,
        'deadline_changed',
        `Approaching deadline: ${task.code}`,
        `"${task.title}" is due ${diff === 0 ? 'today' : `in ${diff} day${diff === 1 ? '' : 's'}`}.`,
        '/tasks'
      );
      alertsCreated += 1;
    }
  }

  return { overdueCount, dueSoonCount, alertsCreated };
}

export async function handleTaskLifecycleAutomation(
  organizationId: string,
  actorId: string,
  previous: Task | null,
  current: Task
): Promise<void> {
  await syncProjectProgress(organizationId, current.projectId);

  if (!previous) {
    if (current.assigneeId && current.assigneeId !== actorId) {
      await notifyUser(
        organizationId,
        current.assigneeId,
        'task_assigned',
        `Assigned to ${current.code}`,
        `You were assigned "${current.title}".`,
        '/tasks'
      );
    }
    return;
  }

  if (previous.assigneeId !== current.assigneeId && current.assigneeId !== actorId) {
    await notifyUser(
      organizationId,
      current.assigneeId,
      'task_assigned',
      `Reassigned: ${current.code}`,
      `You are now the assignee for "${current.title}".`,
      '/tasks'
    );
  }

  if (previous.dueDate !== current.dueDate && current.assigneeId !== actorId) {
    await notifyUser(
      organizationId,
      current.assigneeId,
      'deadline_changed',
      `Deadline updated: ${current.code}`,
      `Due date for "${current.title}" changed to ${current.dueDate.slice(0, 10)}.`,
      '/tasks'
    );
  }

  if (previous.status !== 'Completed' && current.status === 'Completed') {
    const project = await repo.getProject(current.projectId, organizationId);
    const recipients = new Set<string>([current.reporterId, project?.managerId || '']);
    recipients.delete(actorId);
    for (const uid of recipients) {
      if (!uid) continue;
      await notifyUser(
        organizationId,
        uid,
        'task_completed',
        `Completed: ${current.code}`,
        `"${current.title}" was marked Completed.`,
        '/kanban'
      );
    }
  }
}
