import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNexora } from '../context/NexoraContext.tsx';
import { evaluateTaskRisk, daysUntil } from '../utils/risk.ts';
import { formatRelativeTime, formatShortDate } from '../utils/format.ts';
import { TaskDetailModal } from '../components/TaskDetailModal.tsx';
import { Avatar } from '../components/Avatar.tsx';

const STATUS_COLORS: Record<string, string> = {
  'To Do': '#94A3B8',
  'In Progress': '#2563EB',
  'In Review': '#D97706',
  Completed: '#16A34A',
};

export function DashboardPage() {
  const { workspace, stats, workloads, canManage, runDeadlineCheck, isDemo } = useNexora();
  const navigate = useNavigate();
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const memberMap = useMemo(
    () => new Map((workspace?.members || []).map((m) => [m.id, m])),
    [workspace?.members]
  );

  const projectProgressData = useMemo(
    () =>
      (workspace?.projects || []).slice(0, 8).map((p) => ({
        name: p.code,
        fullTitle: p.title,
        progress: p.progress,
      })),
    [workspace?.projects]
  );

  const taskStatusData = useMemo(() => {
    const counts = new Map<string, number>([
      ['To Do', 0],
      ['In Progress', 0],
      ['In Review', 0],
      ['Completed', 0],
    ]);
    for (const task of workspace?.tasks || []) {
      counts.set(task.status, (counts.get(task.status) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name],
    }));
  }, [workspace?.tasks]);

  const riskItems = useMemo(() => {
    const tasks = workspace?.tasks || [];
    return tasks
      .map((task) => ({
        task,
        risk: evaluateTaskRisk(task, tasks, workloads),
      }))
      .filter((item) => item.risk.level !== 'Low')
      .sort((a, b) => b.risk.score - a.risk.score)
      .slice(0, 6);
  }, [workspace?.tasks, workloads]);

  const upcomingDeadlines = useMemo(() => {
    return (workspace?.tasks || [])
      .filter((t) => t.status !== 'Completed')
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 6);
  }, [workspace?.tasks]);

  return (
    <div className="space-y-6">
      {/* Header summary strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isDemo
              ? 'TechNova Solutions interactive demo workspace · Changes remain local'
              : `${workspace?.organization.name} · Portfolio overview`}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-0.5">
            Project delivery at a glance
          </h2>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {canManage && (
            <button
              type="button"
              onClick={runDeadlineCheck}
              className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Run deadline check
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/kanban')}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Kanban
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Projects</span>
            <FolderKanban className="h-3.5 w-3.5" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {stats.totalProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.activeProjects} active · {stats.onHoldProjects} on hold
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Tasks</span>
            <CheckCircle2 className="h-3.5 w-3.5" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {stats.totalTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.completedTasks} done · {stats.pendingTasks} open
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Team Members</span>
            <Users className="h-3.5 w-3.5" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {stats.totalMembers}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.overloadedMembers} overloaded
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-slate-500 dark:text-slate-400 text-xs font-medium">Active Projects</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {stats.activeProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.overallProgress}% avg completion
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-slate-500 dark:text-slate-400 text-xs font-medium">Completed</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.completedProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.onHoldProjects} on hold
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Overdue Tasks</span>
            <CalendarClock className="h-3.5 w-3.5" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
            {stats.overdueTasks}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.highRiskTasks} high risk
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Project progress
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Completion percentage derived directly from linked tasks
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View projects
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectProgressData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(37,99,235,0.06)' }}
                  formatter={(value) => [`${value}%`, 'Completion']}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid rgba(148,163,184,0.35)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="progress" fill="#2563EB" radius={[5, 5, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col">
          <div className="mb-2">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Task status breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribution across Kanban columns
            </p>
          </div>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={taskStatusData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {taskStatusData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} tasks`, name]}
                  contentStyle={{ borderRadius: 8, fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-auto pt-3 border-t border-slate-100 dark:border-slate-800">
            {taskStatusData.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span
                    className="h-2 w-2 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Operational Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Rule-Based Risk Detection */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Task risk detection
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">Rule-based checks</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Risk</th>
                  <th className="px-5 py-2.5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {riskItems.map(({ task, risk }) => (
                  <tr
                    key={task.id}
                    onClick={() => setSelectedTaskId(task.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
                        {task.title}
                      </p>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        {task.code} · {memberMap.get(task.assigneeId)?.name || 'Unassigned'}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          risk.level === 'High'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {risk.level}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {risk.reasons[0]}
                    </td>
                  </tr>
                ))}
                {riskItems.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-sm text-slate-500">
                      No elevated risks detected. All active tasks look on track.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upcoming Deadlines + Activity */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Upcoming deadlines
              </h3>
              <button
                type="button"
                onClick={() => navigate('/calendar')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Calendar
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingDeadlines.map((task) => {
                const diff = daysUntil(task.dueDate);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className="w-full px-5 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {task.code} · {task.priority}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 font-medium ${
                        diff < 0
                          ? 'text-red-600 dark:text-red-400'
                          : diff <= 3
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatShortDate(task.dueDate)}
                    </span>
                  </button>
                );
              })}
              {upcomingDeadlines.length === 0 && (
                <p className="px-5 py-6 text-center text-sm text-slate-500">
                  No pending deadlines.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                Recent activity
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(workspace?.activities || []).slice(0, 4).map((act) => {
                const actor = memberMap.get(act.actorId);
                return (
                  <div key={act.id} className="px-5 py-3 flex items-start gap-2.5">
                    <Avatar name={actor?.name || 'User'} avatarUrl={actor?.avatarUrl} size="xs" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {actor?.name || 'Team member'}
                        </span>{' '}
                        {act.summary}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                        {formatRelativeTime(act.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <TaskDetailModal taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
