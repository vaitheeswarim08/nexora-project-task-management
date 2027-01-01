import { useMemo, useState, type FormEvent } from 'react';
import {
  LayoutGrid,
  List,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Modal } from '../components/Modal.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { TaskDetailModal } from '../components/TaskDetailModal.tsx';
import { formatDate, formatRelativeTime, toInputDate } from '../utils/format.ts';
import type { PriorityLevel, Project, ProjectStatus } from '../types/nexora.ts';

const PROJECT_STATUSES: ProjectStatus[] = ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'];
const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];

function statusTextColor(status: ProjectStatus): string {
  switch (status) {
    case 'Active':
      return 'text-blue-700 dark:text-blue-400';
    case 'Completed':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'On Hold':
      return 'text-amber-700 dark:text-amber-400';
    case 'Cancelled':
      return 'text-red-700 dark:text-red-400';
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

export function ProjectsPage() {
  const {
    workspace,
    globalSearch,
    canManage,
    user,
    createProject,
    updateProject,
    deleteProject,
    addComment,
  } = useNexora();

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [discussionInput, setDiscussionInput] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web Platform');
  const [status, setStatus] = useState<ProjectStatus>('Active');
  const [priority, setPriority] = useState<PriorityLevel>('High');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  );
  const [managerId, setManagerId] = useState(() => user?.id || '');
  const [budget, setBudget] = useState('');

  const memberMap = useMemo(
    () => new Map((workspace?.members || []).map((m) => [m.id, m])),
    [workspace?.members]
  );

  const filteredProjects = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return (workspace?.projects || []).filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && p.priority !== priorityFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.code.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace?.projects, globalSearch, statusFilter, priorityFilter]);

  const activeProject = useMemo(
    () => (workspace?.projects || []).find((p) => p.id === activeProjectId) || null,
    [workspace?.projects, activeProjectId]
  );

  const activeProjectTasks = useMemo(
    () => (workspace?.tasks || []).filter((t) => t.projectId === activeProjectId),
    [workspace?.tasks, activeProjectId]
  );

  const activeProjectComments = useMemo(
    () => (workspace?.comments || []).filter((c) => c.projectId === activeProjectId && !c.taskId),
    [workspace?.comments, activeProjectId]
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const created = await createProject({
      title: title.trim(),
      description: description.trim(),
      startDate: new Date(startDate).toISOString(),
      dueDate: new Date(dueDate).toISOString(),
      priority,
      status,
      managerId: managerId || user?.id || '',
      memberIds: [managerId || user?.id || ''].filter(Boolean),
      category: category.trim() || 'General',
      budget: budget.trim(),
    });
    if (created) {
      setTitle('');
      setDescription('');
      setBudget('');
      setCreateOpen(false);
    }
  };

  const handlePostDiscussion = async (e: FormEvent) => {
    e.preventDefault();
    if (!discussionInput.trim() || !activeProject) return;
    const ok = await addComment({ projectId: activeProject.id, content: discussionInput.trim() });
    if (ok) setDiscussionInput('');
  };

  const renderTaskCount = (project: Project) =>
    (workspace?.tasks || []).filter((t) => t.projectId === project.id).length;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            {['All', 'Active', 'Completed', 'On Hold', 'Planning'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === s
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            <option value="All">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-400'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-2 transition-colors ${
                viewMode === 'table'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-400'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setManagerId(user?.id || '');
                setCreateOpen(true);
              }}
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Project
            </button>
          )}
        </div>
      </div>

      {/* Grid or Table */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No matching projects
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Adjust your filters or create a new project to start tracking delivery.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProjects.map((project) => {
            const manager = memberMap.get(project.managerId);
            const taskCount = renderTaskCount(project);
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => setActiveProjectId(project.id)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{project.code} · {project.category}</span>
                  <span className={`font-semibold ${statusTextColor(project.status)}`}>
                    {project.status}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-50">
                  {project.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                  {project.description}
                </p>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 w-full">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Progress · <span className="font-mono tabular-nums">{taskCount}</span> tasks
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {project.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all"
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={manager?.name || 'Manager'} avatarUrl={manager?.avatarUrl} size="xs" />
                      <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                        {manager?.name || 'Unassigned'}
                      </span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      Due {formatDate(project.dueDate)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3">Project</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Priority</th>
                <th className="px-3 py-3">Manager</th>
                <th className="px-3 py-3 text-right">Progress</th>
                <th className="px-5 py-3 text-right">Due Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProjects.map((project) => (
                <tr
                  key={project.id}
                  onClick={() => setActiveProjectId(project.id)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {project.title}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      {project.code} · {project.category} · {renderTaskCount(project)} tasks
                    </p>
                  </td>
                  <td className={`px-3 py-3 font-medium text-xs ${statusTextColor(project.status)}`}>
                    {project.status}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {project.priority}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-700 dark:text-slate-300">
                    {memberMap.get(project.managerId)?.name || '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {project.progress}%
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-500">
                    {formatDate(project.dueDate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create new project"
        subtitle="Assign a manager, timeline, and priority to begin tracking tasks."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Project title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Customer Portal v2"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline scope, deliverables, and key outcomes..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Due date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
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
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Project manager
              </label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                {(workspace?.members || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                Budget (optional)
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="$50,000"
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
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
              Create project
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Detail Modal */}
      {activeProject && (
        <Modal
          open={Boolean(activeProject)}
          onClose={() => setActiveProjectId(null)}
          title={`${activeProject.code} — ${activeProject.title}`}
          subtitle={`${activeProject.category} · ${formatDate(activeProject.startDate)} → ${formatDate(activeProject.dueDate)}`}
          maxWidthClass="max-w-3xl"
        >
          <div className="space-y-6">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {activeProject.description}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Status</label>
                <select
                  value={activeProject.status}
                  disabled={!canManage}
                  onChange={(e) =>
                    updateProject(activeProject.id, { status: e.target.value as ProjectStatus })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Priority</label>
                <select
                  value={activeProject.priority}
                  disabled={!canManage}
                  onChange={(e) =>
                    updateProject(activeProject.id, { priority: e.target.value as PriorityLevel })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Due date</label>
                <input
                  type="date"
                  value={toInputDate(activeProject.dueDate)}
                  disabled={!canManage}
                  onChange={(e) =>
                    e.target.value &&
                    updateProject(activeProject.id, { dueDate: new Date(e.target.value).toISOString() })
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Progress</label>
                <div className="h-9 flex items-center font-mono text-sm font-semibold tabular-nums">
                  {activeProject.progress}% complete
                </div>
              </div>
            </div>

            {/* Project tasks */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                Related tasks ({activeProjectTasks.length})
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-60 overflow-y-auto">
                {activeProjectTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTaskId(t.id)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        <span className="font-mono text-xs text-slate-500 mr-2">{t.code}</span>
                        {t.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {memberMap.get(t.assigneeId)?.name || 'Unassigned'} · {t.priority}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400 shrink-0">
                      {t.status}
                    </span>
                  </button>
                ))}
                {activeProjectTasks.length === 0 && (
                  <p className="px-3.5 py-4 text-xs text-slate-500">No tasks linked yet.</p>
                )}
              </div>
            </div>

            {/* Project discussion */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Project discussion ({activeProjectComments.length})
              </h4>
              <div className="space-y-2.5 max-h-40 overflow-y-auto">
                {activeProjectComments.map((cmt) => {
                  const author = memberMap.get(cmt.authorId);
                  return (
                    <div key={cmt.id} className="flex items-start gap-2.5 text-sm">
                      <Avatar name={author?.name || 'User'} avatarUrl={author?.avatarUrl} size="xs" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {author?.name}
                          </span>{' '}
                          · {formatRelativeTime(cmt.createdAt)}
                        </p>
                        <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                          {cmt.content}
                        </p>
                      </div>
                    </div>
                  );
                })}
                {activeProjectComments.length === 0 && (
                  <p className="text-xs text-slate-500">No project updates posted yet.</p>
                )}
              </div>
              <form onSubmit={handlePostDiscussion} className="flex gap-2">
                <input
                  type="text"
                  value={discussionInput}
                  onChange={(e) => setDiscussionInput(e.target.value)}
                  placeholder="Share a project update..."
                  className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                />
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Send className="h-3.5 w-3.5" />
                  Post
                </button>
              </form>
            </div>

            {canManage && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await deleteProject(activeProject.id);
                    if (ok) setActiveProjectId(null);
                  }}
                  className="text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete project
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProjectId(null)}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      <TaskDetailModal taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />
    </div>
  );
}
