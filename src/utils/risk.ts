import type { MemberWorkload, Project, Task, TaskRisk, User } from '../types/nexora.ts';

const MS_PER_DAY = 86_400_000;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysUntil(dateIso: string, now: Date = new Date()): number {
  const target = startOfDay(new Date(dateIso)).getTime();
  const current = startOfDay(now).getTime();
  return Math.round((target - current) / MS_PER_DAY);
}

export function isTaskOverdue(task: Task, now: Date = new Date()): boolean {
  if (task.status === 'Completed') return false;
  return daysUntil(task.dueDate, now) < 0;
}

export function isTaskBlocked(task: Task, allTasks: Task[]): Task[] {
  if (!task.dependencyIds || task.dependencyIds.length === 0) return [];
  const taskMap = new Map(allTasks.map((t) => [t.id, t]));
  return task.dependencyIds
    .map((id) => taskMap.get(id))
    .filter((dep): dep is Task => Boolean(dep) && dep!.status !== 'Completed');
}

export function computeMemberWorkloads(
  members: User[],
  tasks: Task[],
  now: Date = new Date()
): MemberWorkload[] {
  return members.map((member) => {
    const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
    const completed = memberTasks.filter((t) => t.status === 'Completed').length;
    const pendingTasks = memberTasks.filter((t) => t.status !== 'Completed');
    const pending = pendingTasks.length;
    const overdue = pendingTasks.filter((t) => isTaskOverdue(t, now)).length;
    const estimatedPendingHours = pendingTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);

    let status: MemberWorkload['status'] = 'Balanced';
    if (pending >= 6 || overdue >= 2 || estimatedPendingHours >= 48) {
      status = 'Overloaded';
    } else if (pending >= 4 || overdue === 1 || estimatedPendingHours >= 30) {
      status = 'Heavy';
    } else if (pending <= 2) {
      status = 'Available';
    }

    return {
      userId: member.id,
      name: member.name,
      role: member.role,
      jobTitle: member.jobTitle,
      avatarUrl: member.avatarUrl,
      assigned: memberTasks.length,
      completed,
      pending,
      overdue,
      estimatedPendingHours,
      status,
    };
  });
}

export function evaluateTaskRisk(
  task: Task,
  allTasks: Task[],
  workloads: MemberWorkload[],
  now: Date = new Date()
): TaskRisk {
  if (task.status === 'Completed') {
    return {
      level: 'Low',
      score: 0,
      reasons: ['Completed'],
      isOverdue: false,
      isDueSoon: false,
      isBlocked: false,
      assigneeOverloaded: false,
    };
  }

  const reasons: string[] = [];
  let score = 0;

  const diffDays = daysUntil(task.dueDate, now);
  const overdue = diffDays < 0;
  const dueSoon = diffDays >= 0 && diffDays <= 3;

  if (overdue) {
    score += 4;
    const absDays = Math.abs(diffDays);
    reasons.push(`Overdue by ${absDays} day${absDays === 1 ? '' : 's'}`);
  } else if (dueSoon) {
    score += 2;
    reasons.push(diffDays === 0 ? 'Due today' : `Due in ${diffDays} day${diffDays === 1 ? '' : 's'}`);
  }

  if (task.priority === 'Critical') {
    score += 2;
    reasons.push('Critical priority still open');
  } else if (task.priority === 'High' && (overdue || dueSoon || task.status === 'To Do')) {
    score += 1;
    reasons.push('High priority pending action');
  }

  const blockers = isTaskBlocked(task, allTasks);
  const blocked = blockers.length > 0;
  if (blocked) {
    score += 3;
    const names = blockers.map((b) => b.code).join(', ');
    reasons.push(`Blocked by incomplete ${blockers.length === 1 ? 'dependency' : 'dependencies'} (${names})`);
  }

  const workload = workloads.find((w) => w.userId === task.assigneeId);
  const assigneeOverloaded = workload?.status === 'Overloaded';
  if (assigneeOverloaded && workload) {
    score += 2;
    reasons.push(`Assigned to overloaded member (${workload.name}: ${workload.pending} open tasks)`);
  }

  const level: TaskRisk['level'] = score >= 4 ? 'High' : score >= 2 ? 'Medium' : 'Low';
  if (reasons.length === 0) {
    reasons.push('On track');
  }

  return {
    level,
    score,
    reasons,
    isOverdue: overdue,
    isDueSoon: dueSoon,
    isBlocked: blocked,
    assigneeOverloaded,
  };
}

export function calculateProjectProgress(projectId: string, tasks: Task[]): number {
  const projectTasks = tasks.filter((t) => t.projectId === projectId);
  if (projectTasks.length === 0) return 0;
  const completedCount = projectTasks.filter((t) => t.status === 'Completed').length;
  return Math.round((completedCount / projectTasks.length) * 100);
}

export function recalculateProjectsProgress(projects: Project[], tasks: Task[]): Project[] {
  return projects.map((project) => {
    const projectTasks = tasks.filter((t) => t.projectId === project.id);
    if (projectTasks.length === 0) return project;
    const progress = calculateProjectProgress(project.id, tasks);
    return { ...project, progress };
  });
}

export function computeDashboardStats(
  projects: Project[],
  tasks: Task[],
  members: User[],
  now: Date = new Date()
) {
  const workloads = computeMemberWorkloads(members, tasks, now);
  const activeProjects = projects.filter((p) => p.status === 'Active').length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const onHoldProjects = projects.filter((p) => p.status === 'On Hold').length;
  const planningProjects = projects.filter((p) => p.status === 'Planning').length;

  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasks = tasks.length - completedTasks;
  const overdueTasks = tasks.filter((t) => isTaskOverdue(t, now)).length;
  const highRiskTasks = tasks.filter((t) => evaluateTaskRisk(t, tasks, workloads, now).level === 'High').length;
  const overallProgress =
    tasks.length === 0 ? 0 : Math.round((completedTasks / tasks.length) * 100);

  return {
    totalProjects: projects.length,
    activeProjects,
    completedProjects,
    onHoldProjects,
    planningProjects,
    totalTasks: tasks.length,
    completedTasks,
    pendingTasks,
    overdueTasks,
    highRiskTasks,
    totalMembers: members.length,
    overallProgress,
    overloadedMembers: workloads.filter((w) => w.status === 'Overloaded').length,
  };
}
