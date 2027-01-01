import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNexora } from '../context/NexoraContext.tsx';

const PRIORITY_COLORS: Record<string, string> = {
  Low: '#94A3B8',
  Medium: '#3B82F6',
  High: '#D97706',
  Critical: '#DC2626',
};

const STATUS_COLORS: Record<string, string> = {
  'To Do': '#94A3B8',
  'In Progress': '#2563EB',
  'In Review': '#D97706',
  Completed: '#16A34A',
};

export function AnalyticsPage() {
  const { workspace, stats, workloads } = useNexora();

  const projectProgress = useMemo(
    () =>
      (workspace?.projects || []).map((p) => ({
        name: p.code,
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
    for (const t of workspace?.tasks || []) {
      counts.set(t.status, (counts.get(t.status) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name],
    }));
  }, [workspace?.tasks]);

  const priorityData = useMemo(() => {
    const counts = new Map<string, number>([
      ['Low', 0],
      ['Medium', 0],
      ['High', 0],
      ['Critical', 0],
    ]);
    for (const t of workspace?.tasks || []) {
      counts.set(t.priority, (counts.get(t.priority) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
      color: PRIORITY_COLORS[name],
    }));
  }, [workspace?.tasks]);

  const teamProductivity = useMemo(
    () =>
      workloads.slice(0, 8).map((w) => ({
        name: w.name.split(' ')[0],
        completed: w.completed,
        pending: w.pending,
      })),
    [workloads]
  );

  const monthlyActivity = useMemo(() => {
    const months: { key: string; label: string; created: number; completed: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        created: 0,
        completed: 0,
      });
    }
    for (const t of workspace?.tasks || []) {
      const createdKey = t.createdAt.slice(0, 7);
      const bucket = months.find((m) => m.key === createdKey);
      if (bucket) {
        bucket.created += 1;
        if (t.status === 'Completed') bucket.completed += 1;
      } else if (months.length > 0) {
        months[months.length - 1].created += 1;
        if (t.status === 'Completed') months[months.length - 1].completed += 1;
      }
    }
    return months;
  }, [workspace?.tasks]);

  return (
    <div className="space-y-5">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Overall Completion</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {stats.overallProgress}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Completed Tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.completedTasks}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Pending Tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {stats.pendingTasks}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">High Risk Tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
            {stats.highRiskTasks}
          </p>
        </div>
      </div>

      {/* Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Project progress
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Percent of tasks completed per project</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => [`${v}%`, 'Progress']} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="progress" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Task status distribution
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Current task count across workflow states</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={taskStatusData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={2}>
                  {taskStatusData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Priority distribution
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Tasks grouped by urgency level</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {priorityData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Team productivity
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Completed vs. open tasks by member</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teamProductivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="completed" stackId="a" fill="#16A34A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="pending" stackId="a" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Project Activity */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
          Monthly project activity
        </h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Task creation and completion trend derived from actual task timestamps
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyActivity}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area type="monotone" dataKey="created" stroke="#2563EB" fill="rgba(37,99,235,0.14)" strokeWidth={2} />
              <Area type="monotone" dataKey="completed" stroke="#16A34A" fill="rgba(22,163,74,0.14)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
