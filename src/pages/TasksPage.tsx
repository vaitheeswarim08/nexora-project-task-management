import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Modal } from '../components/Modal.tsx';
import { TaskDetailModal } from '../components/TaskDetailModal.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { evaluateTaskRisk } from '../utils/risk.ts';
import { formatDate } from '../utils/format.ts';
import type { PriorityLevel, TaskStatus } from '../types/nexora.ts';

const STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Completed'];
const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];
const PAGE_SIZE = 12;

export function TasksPage() {
  const { workspace, workloads, globalSearch, canManage, user, createTask } = useNexora();

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<'dueDate' | 'priority' | 'title'>('dueDate');
  const [page, setPage] = useState(1);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
  );
  const [labelsInput, setLabelsInput] = useState('');
  const [estimatedHours, setEstimatedHours] = useState(8);

  const memberMap = useMemo(
    () => new Map((workspace?.members || []).map((m) => [m.id, m])),
    [workspace?.members]
  );
  const projectMap = useMemo(
    () => new Map((workspace?.projects || []).map((p) => [p.id, p])),
    [workspace?.projects]
  );

  const filteredTasks = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    const priorityRank: Record<PriorityLevel, number> = {
      Critical: 4,
      High: 3,
      Medium: 2,
      Low: 1,
    };

    return (workspace?.tasks || [])
      .filter((t) => {
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
        if (projectFilter !== 'All' && t.projectId !== projectFilter) return false;
        if (assigneeFilter !== 'All' && t.assigneeId !== assigneeFilter) return false;
        if (
          q &&
          !t.title.toLowerCase().includes(q) &&
          !t.code.toLowerCase().includes(q) &&
          !t.labels.some((l) => l.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortKey === 'title') return a.title.localeCompare(b.title);
        if (sortKey === 'priority') return priorityRank[b.priority] - priorityRank[a.priority];
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });
  }, [workspace?.tasks, globalSearch, statusFilter, priorityFilter, projectFilter, assigneeFilter, sortKey]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleTasks = filteredTasks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportCsv = () => {
    const header = ['Code', 'Title', 'Project', 'Status', 'Priority', 'Assignee', 'Due Date'];
    const rows = filteredTasks.map((t) => [
      t.code,
      `"${t.title.replace(/"/g, '""')}"`,
      `"${(projectMap.get(t.projectId)?.title || '').replace(/"/g, '""')}"`,
      t.status,
      t.priority,
      `"${(memberMap.get(t.assigneeId)?.name || '').replace(/"/g, '""')}"`,
      t.dueDate.slice(0, 10),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nexora-tasks.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    const targetProjectId = projectId || workspace?.projects[0]?.id;
    if (!title.trim() || !targetProjectId) return;
    const created = await createTask({
      projectId: targetProjectId,
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assigneeId: assigneeId || user?.id || workspace?.members[0]?.id || '',
      startDate: new Date().toISOString(),
      dueDate: new Date(dueDate).toISOString(),
      labels: labelsInput
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean),
      subtasks: [],
      dependencyIds: [],
      estimatedHours: Number(estimatedHours) || 4,
    });
    if (created) {
      setTitle('');
      setDescription('');
      setLabelsInput('');
      setCreateOpen(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter status"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium"
          >
            <option value="All">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter priority"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium"
          >
            <option value="All">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter project"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium max-w-[190px]"
          >
            <option value="All">All projects</option>
            {(workspace?.projects || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.title}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => {
              setAssigneeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter assignee"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium"
          >
            <option value="All">All members</option>
            {(workspace?.members || []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as 'dueDate' | 'priority' | 'title')}
            aria-label="Sort tasks"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium"
          >
            <option value="dueDate">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setProjectId(workspace?.projects[0]?.id || '');
                setAssigneeId(user?.id || '');
                setCreateOpen(true);
              }}
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="px-5 py-3">Task</th>
              <th className="px-3 py-3">Project</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Priority</th>
              <th className="px-3 py-3">Risk</th>
              <th className="px-3 py-3">Assignee</th>
              <th className="px-5 py-3 text-right">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleTasks.map((task) => {
              const assignee = memberMap.get(task.assigneeId);
              const project = projectMap.get(task.projectId);
              const risk = evaluateTaskRisk(task, workspace?.tasks || [], workloads);

              return (
                <tr
                  key={task.id}
                  onClick={() => setSelectedTaskId(task.id)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[290px]">
                      {task.title}
                    </p>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {task.code}
                      {task.labels.length > 0 ? ` · ${task.labels.slice(0, 2).join(' · ')}` : ''}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {project?.code || '—'}
                  </td>
                  <td className="px-3 py-3 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {task.status}
                  </td>
                  <td
                    className={`px-3 py-3 text-xs font-semibold whitespace-nowrap ${
                      task.priority === 'Critical'
                        ? 'text-red-600 dark:text-red-400'
                        : task.priority === 'High'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {task.priority}
                  </td>
                  <td
                    className={`px-3 py-3 text-xs font-medium whitespace-nowrap ${
                      risk.level === 'High'
                        ? 'text-red-600 dark:text-red-400'
                        : risk.level === 'Medium'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {risk.level}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Avatar name={assignee?.name || 'User'} avatarUrl={assignee?.avatarUrl} size="xs" />
                      <span className="text-xs text-slate-700 dark:text-slate-300">
                        {assignee?.name || 'Unassigned'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {formatDate(task.dueDate)}
                  </td>
                </tr>
              );
            })}
            {visibleTasks.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                  No tasks match your current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing {visibleTasks.length} of {filteredTasks.length} tasks
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Create Task Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create new task"
        subtitle="Link the task to a project and assign an owner."
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Task title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Implement webhook signature check"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                {(workspace?.projects || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Assignee</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                {(workspace?.members || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Est. hours</label>
              <input
                type="number"
                min={1}
                max={200}
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(Number(e.target.value))}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">Due date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Labels (comma-separated)</label>
              <input
                type="text"
                value={labelsInput}
                onChange={(e) => setLabelsInput(e.target.value)}
                placeholder="Backend, Security"
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Create task
            </button>
          </div>
        </form>
      </Modal>

      <TaskDetailModal taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
