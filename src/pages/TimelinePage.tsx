import { useMemo, useState } from 'react';
import { useNexora } from '../context/NexoraContext.tsx';
import { formatShortDate } from '../utils/format.ts';

export function TimelinePage() {
  const { workspace } = useNexora();
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const projects = useMemo(
    () =>
      (workspace?.projects || [])
        .filter((p) => statusFilter === 'All' || p.status === statusFilter)
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()),
    [workspace?.projects, statusFilter]
  );

  const bounds = useMemo(() => {
    if (projects.length === 0) {
      const now = Date.now();
      return { min: now - 30 * 86_400_000, max: now + 30 * 86_400_000 };
    }
    let min = Math.min(...projects.map((p) => new Date(p.startDate).getTime()));
    let max = Math.max(...projects.map((p) => new Date(p.dueDate).getTime()));
    const pad = 5 * 86_400_000;
    min -= pad;
    max += pad;
    if (max <= min) max = min + 30 * 86_400_000;
    return { min, max };
  }, [projects]);

  const span = bounds.max - bounds.min;
  const todayPct = Math.max(0, Math.min(100, ((Date.now() - bounds.min) / span) * 100));

  const ticks = useMemo(() => {
    const out: { pct: number; label: string }[] = [];
    const count = 6;
    for (let i = 0; i <= count; i += 1) {
      const t = bounds.min + (span * i) / count;
      out.push({
        pct: (i / count) * 100,
        label: new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      });
    }
    return out;
  }, [bounds.min, span]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Gantt-style schedule showing project windows, completion fill, and current date marker.
        </p>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
          {['All', 'Active', 'Completed', 'On Hold'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                statusFilter === s
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="min-w-[780px]">
          {/* Header ticks */}
          <div className="grid grid-cols-12 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40">
            <div className="col-span-4 px-5 py-3 text-xs font-semibold text-slate-500">
              Project
            </div>
            <div className="col-span-8 relative px-4 py-3">
              <div className="relative h-4">
                {ticks.map((tick) => (
                  <span
                    key={tick.label}
                    style={{ left: `${tick.pct}%` }}
                    className="absolute -translate-x-1/2 font-mono text-[11px] tabular-nums text-slate-500 whitespace-nowrap"
                  >
                    {tick.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {projects.map((p) => {
              const start = new Date(p.startDate).getTime();
              const end = new Date(p.dueDate).getTime();
              const leftPct = Math.max(0, ((start - bounds.min) / span) * 100);
              const widthPct = Math.max(4, ((end - start) / span) * 100);
              const barBg =
                p.status === 'Completed'
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800'
                  : p.status === 'On Hold'
                    ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800'
                    : 'bg-blue-100 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800';
              const barFill =
                p.status === 'Completed'
                  ? 'bg-emerald-600'
                  : p.status === 'On Hold'
                    ? 'bg-amber-500'
                    : 'bg-blue-600';

              return (
                <div key={p.id} className="grid grid-cols-12 items-center">
                  <div className="col-span-4 px-5 py-4 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {p.title}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                      {p.code} · {formatShortDate(p.startDate)} – {formatShortDate(p.dueDate)} ·{' '}
                      {p.status}
                    </p>
                  </div>
                  <div className="col-span-8 relative px-4 py-4">
                    <div
                      style={{ left: `${todayPct}%` }}
                      className="absolute top-0 bottom-0 w-px bg-red-500/70 pointer-events-none z-10"
                      aria-hidden="true"
                    />
                    <div className="relative h-7 w-full">
                      <div
                        style={{ left: `${leftPct}%`, width: `${Math.min(widthPct, 100 - leftPct)}%` }}
                        className={`absolute top-0 h-7 rounded-md border overflow-hidden ${barBg}`}
                        title={`${p.title}: ${p.progress}% complete`}
                      >
                        <div
                          className={`h-full ${barFill} opacity-85 transition-all`}
                          style={{ width: `${p.progress}%` }}
                        />
                        <span className="absolute inset-0 px-2 flex items-center text-[11px] font-mono font-semibold text-slate-900 dark:text-slate-50 tabular-nums mix-blend-normal drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)]">
                          {p.progress}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {projects.length === 0 && (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                No projects match this filter.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
