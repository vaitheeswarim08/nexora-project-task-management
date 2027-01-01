import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { TaskDetailModal } from '../components/TaskDetailModal.tsx';
import { isTaskOverdue } from '../utils/risk.ts';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const { workspace } = useNexora();
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const items: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) items.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) items.push(new Date(year, month, d));
    while (items.length % 7 !== 0) items.push(null);
    return items;
  }, [year, month]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, typeof workspace extends null ? never : NonNullable<typeof workspace>['tasks']>();
    for (const task of workspace?.tasks || []) {
      const key = task.dueDate.slice(0, 10);
      const list = map.get(key) || [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [workspace?.tasks]);

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
          {monthLabel}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewDate(new Date())}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            aria-label="Previous month"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            aria-label="Next month"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="min-w-[700px]">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-3 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {cells.map((date, idx) => {
              if (!date) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[108px] bg-slate-50/50 dark:bg-slate-950/20"
                  />
                );
              }
              const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
                2,
                '0'
              )}-${String(date.getDate()).padStart(2, '0')}`;
              const dayTasks = tasksByDate.get(key) || [];
              const isToday = key === todayKey;

              return (
                <div key={key} className="min-h-[108px] p-2 flex flex-col gap-1">
                  <span
                    className={`font-mono text-xs tabular-nums w-6 h-6 inline-flex items-center justify-center rounded-md ${
                      isToday
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  <div className="space-y-1 mt-0.5">
                    {dayTasks.slice(0, 3).map((t) => {
                      const overdue = isTaskOverdue(t);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className={`w-full text-left px-1.5 py-1 rounded text-[11px] leading-tight truncate cursor-pointer ${
                            t.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : overdue
                                ? 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                                : 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                          }`}
                        >
                          {t.code} {t.title}
                        </button>
                      );
                    })}
                    {dayTasks.length > 3 && (
                      <p className="text-[10px] font-mono text-slate-500 px-1">
                        +{dayTasks.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <TaskDetailModal taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
