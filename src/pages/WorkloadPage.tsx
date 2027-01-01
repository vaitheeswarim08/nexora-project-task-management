import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Avatar } from '../components/Avatar.tsx';

export function WorkloadPage() {
  const { workloads } = useNexora();

  const overloaded = workloads.filter((w) => w.status === 'Overloaded');
  const available = workloads.filter((w) => w.status === 'Available');

  const chartData = workloads.map((w) => ({
    name: w.name.split(' ')[0],
    pending: w.pending,
    completed: w.completed,
    overdue: w.overdue,
  }));

  return (
    <div className="space-y-5">
      {/* Rebalancing recommendation */}
      {overloaded.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/25 px-5 py-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-900 dark:text-amber-200">
              Capacity alert: {overloaded.map((o) => o.name).join(', ')} overloaded
            </p>
            <p className="text-amber-800 dark:text-amber-300 text-xs mt-1">
              {available.length > 0
                ? `Consider reassigning non-critical open tasks to available members such as ${available
                    .slice(0, 3)
                    .map((a) => a.name)
                    .join(', ')}.`
                : 'Review upcoming due dates or redistribute pending tasks across balanced team members.'}
            </p>
          </div>
        </div>
      )}

      {/* Bar Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
          Team workload distribution
        </h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Open, completed, and overdue tasks per member
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="pending" fill="#2563EB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="completed" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="overdue" fill="#DC2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Member Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="px-5 py-3">Member</th>
              <th className="px-3 py-3 text-right">Assigned</th>
              <th className="px-3 py-3 text-right">Completed</th>
              <th className="px-3 py-3 text-right">Pending</th>
              <th className="px-3 py-3 text-right">Overdue</th>
              <th className="px-3 py-3 text-right">Est. Open Hrs</th>
              <th className="px-5 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {workloads.map((w) => (
              <tr key={w.userId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={w.name} avatarUrl={w.avatarUrl} size="sm" />
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{w.name}</p>
                      <p className="text-xs text-slate-500">{w.jobTitle}</p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums">{w.assigned}</td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {w.completed}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {w.pending}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                  {w.overdue}
                </td>
                <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {w.estimatedPendingHours}h
                </td>
                <td
                  className={`px-5 py-3 text-right text-xs font-semibold ${
                    w.status === 'Overloaded'
                      ? 'text-red-600 dark:text-red-400'
                      : w.status === 'Heavy'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {w.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
