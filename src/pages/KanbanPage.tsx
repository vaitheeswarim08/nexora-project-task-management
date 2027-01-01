import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, GitBranch, MessageSquare } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { TaskDetailModal } from '../components/TaskDetailModal.tsx';
import { evaluateTaskRisk, isTaskBlocked } from '../utils/risk.ts';
import { formatShortDate } from '../utils/format.ts';
import type { TaskStatus } from '../types/nexora.ts';

const COLUMNS: { id: TaskStatus; title: string }[] = [
  { id: 'To Do', title: 'To Do' },
  { id: 'In Progress', title: 'In Progress' },
  { id: 'In Review', title: 'In Review' },
  { id: 'Completed', title: 'Completed' },
];

export function KanbanPage() {
  const { workspace, workloads, globalSearch, moveTaskStatus } = useNexora();
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [hoverColumn, setHoverColumn] = useState<TaskStatus | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const memberMap = useMemo(
    () => new Map((workspace?.members || []).map((m) => [m.id, m])),
    [workspace?.members]
  );

  const commentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of workspace?.comments || []) {
      if (c.taskId) map.set(c.taskId, (map.get(c.taskId) || 0) + 1);
    }
    return map;
  }, [workspace?.comments]);

  const filteredTasks = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return (workspace?.tasks || []).filter((t) => {
      if (projectFilter !== 'All' && t.projectId !== projectFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.code.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [workspace?.tasks, projectFilter, globalSearch]);

  const handleDrop = async (targetStatus: TaskStatus) => {
    setHoverColumn(null);
    if (!draggedTaskId) return;
    const task = (workspace?.tasks || []).find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;
    await moveTaskStatus(task.id, targetStatus);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Drag tasks between columns or use step arrows to update status. Predecessor dependencies are checked automatically.
        </p>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter board by project"
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium shrink-0"
        >
          <option value="All">All projects</option>
          {(workspace?.projects || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((col, colIndex) => {
          const columnTasks = filteredTasks.filter((t) => t.status === col.id);
          const isHovered = hoverColumn === col.id;

          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setHoverColumn(col.id);
              }}
              onDragLeave={() => setHoverColumn(null)}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(col.id);
              }}
              className={`rounded-xl border transition-colors min-h-[380px] flex flex-col ${
                isHovered
                  ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50'
              }`}
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {col.title}
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {columnTasks.length}
                </span>
              </div>

              <div className="p-3 space-y-2.5 flex-1">
                {columnTasks.map((task) => {
                  const assignee = memberMap.get(task.assigneeId);
                  const blockers = isTaskBlocked(task, workspace?.tasks || []);
                  const risk = evaluateTaskRisk(task, workspace?.tasks || [], workloads);
                  const commentsCount = commentCounts.get(task.id) || 0;

                  return (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setHoverColumn(null);
                      }}
                      className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 transition-transform cursor-grab active:cursor-grabbing ${
                        draggedTaskId === task.id ? 'opacity-55 scale-[0.98]' : 'hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(task.id)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-mono">{task.code}</span>
                          <span
                            className={`font-semibold ${
                              task.priority === 'Critical'
                                ? 'text-red-600 dark:text-red-400'
                                : task.priority === 'High'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            {task.priority}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {task.title}
                        </h3>
                        {(blockers.length > 0 || risk.level === 'High') && (
                          <p className="mt-1.5 text-[11px] text-red-600 dark:text-red-400 flex items-center gap-1">
                            <GitBranch className="h-3 w-3 shrink-0" />
                            {blockers.length > 0
                              ? `Blocked by ${blockers.map((b) => b.code).join(', ')}`
                              : risk.reasons[0]}
                          </p>
                        )}
                      </button>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar name={assignee?.name || 'User'} avatarUrl={assignee?.avatarUrl} size="xs" />
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
                            {formatShortDate(task.dueDate)}
                          </span>
                          {commentsCount > 0 && (
                            <span className="text-[11px] font-mono text-slate-400 inline-flex items-center gap-0.5">
                              <MessageSquare className="h-3 w-3" />
                              {commentsCount}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={colIndex === 0}
                            onClick={() => moveTaskStatus(task.id, COLUMNS[colIndex - 1].id)}
                            aria-label={`Move ${task.code} left`}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={colIndex === COLUMNS.length - 1}
                            onClick={() => moveTaskStatus(task.id, COLUMNS[colIndex + 1].id)}
                            aria-label={`Move ${task.code} right`}
                            className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
                {columnTasks.length === 0 && (
                  <p className="py-10 text-center text-xs text-slate-400">
                    Drop a task here
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <TaskDetailModal taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
