import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  GitBranch,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { Modal } from './Modal.tsx';
import { Avatar } from './Avatar.tsx';
import { useNexora } from '../context/NexoraContext.tsx';
import type { PriorityLevel, Task, TaskStatus } from '../types/nexora.ts';
import { evaluateTaskRisk, isTaskBlocked } from '../utils/risk.ts';
import {
  formatDate,
  formatFileSize,
  formatRelativeTime,
  toInputDate,
} from '../utils/format.ts';

interface TaskDetailModalProps {
  taskId: string | null;
  onClose: () => void;
}

const STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Completed'];
const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];

export function TaskDetailModal({ taskId, onClose }: TaskDetailModalProps) {
  const {
    workspace,
    workloads,
    user,
    canManage,
    updateTask,
    deleteTask,
    addComment,
    uploadAttachment,
  } = useNexora();

  const [newSubtask, setNewSubtask] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const task = useMemo(
    () => (workspace?.tasks || []).find((t) => t.id === taskId) || null,
    [workspace?.tasks, taskId]
  );

  const project = useMemo(
    () => (workspace?.projects || []).find((p) => p.id === task?.projectId) || null,
    [workspace?.projects, task?.projectId]
  );

  const comments = useMemo(
    () => (workspace?.comments || []).filter((c) => c.taskId === task?.id),
    [workspace?.comments, task?.id]
  );

  const memberMap = useMemo(
    () => new Map((workspace?.members || []).map((m) => [m.id, m])),
    [workspace?.members]
  );

  const risk = useMemo(() => {
    if (!task || !workspace) return null;
    return evaluateTaskRisk(task, workspace.tasks, workloads);
  }, [task, workspace, workloads]);

  const blockers = useMemo(() => {
    if (!task || !workspace) return [];
    return isTaskBlocked(task, workspace.tasks);
  }, [task, workspace]);

  const candidateDependencies = useMemo(() => {
    if (!task || !workspace) return [];
    return workspace.tasks.filter((t) => t.id !== task.id && t.projectId === task.projectId);
  }, [task, workspace]);

  if (!task || !workspace) return null;

  const canEditTask = canManage || task.assigneeId === user?.id;

  const handleToggleSubtask = (subtaskId: string) => {
    if (!canEditTask) return;
    const next = task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    updateTask(task.id, { subtasks: next });
  };

  const handleAddSubtask = (e: FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim() || !canEditTask) return;
    const next = [
      ...task.subtasks,
      {
        id: `st-${Date.now().toString(36)}`,
        title: newSubtask.trim(),
        completed: false,
      },
    ];
    updateTask(task.id, { subtasks: next });
    setNewSubtask('');
  };

  const handleRemoveSubtask = (subtaskId: string) => {
    if (!canEditTask) return;
    updateTask(task.id, { subtasks: task.subtasks.filter((st) => st.id !== subtaskId) });
  };

  const handleToggleDependency = (depId: string) => {
    if (!canManage) return;
    const exists = task.dependencyIds.includes(depId);
    const next = exists
      ? task.dependencyIds.filter((id) => id !== depId)
      : [...task.dependencyIds, depId];
    updateTask(task.id, { dependencyIds: next });
  };

  const handlePostComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    const ok = await addComment({
      taskId: task.id,
      projectId: task.projectId,
      content: commentText.trim(),
    });
    if (ok) setCommentText('');
    setSubmittingComment(false);
  };

  const handleFileChange = async (fileList: FileList | null) => {
    if (!fileList || !fileList[0]) return;
    setUploading(true);
    await uploadAttachment(task.id, fileList[0]);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async () => {
    const ok = await deleteTask(task.id);
    if (ok) onClose();
  };

  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title={`${task.code} — ${task.title}`}
      subtitle={`${project?.title || 'Project'} · Due ${formatDate(task.dueDate)}`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Rule-based risk banner */}
        {risk && risk.level !== 'Low' && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-sm">
            <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                {risk.level} Risk (Rule-based check)
              </p>
              <p className="text-amber-800 dark:text-amber-300 text-xs mt-0.5">
                {risk.reasons.join(' · ')}
              </p>
            </div>
          </div>
        )}

        {/* Controls grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Status
            </label>
            <select
              value={task.status}
              disabled={!canEditTask}
              onChange={(e) => updateTask(task.id, { status: e.target.value as TaskStatus })}
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Priority
            </label>
            <select
              value={task.priority}
              disabled={!canManage}
              onChange={(e) => updateTask(task.id, { priority: e.target.value as PriorityLevel })}
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Assignee
            </label>
            <select
              value={task.assigneeId}
              disabled={!canManage}
              onChange={(e) => updateTask(task.id, { assigneeId: e.target.value })}
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-60"
            >
              {workspace.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Due date
            </label>
            <input
              type="date"
              value={toInputDate(task.dueDate)}
              disabled={!canManage}
              onChange={(e) =>
                e.target.value && updateTask(task.id, { dueDate: new Date(e.target.value).toISOString() })
              }
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-60"
            />
          </div>
        </div>

        {/* Description & metadata */}
        <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Description</h3>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {task.description || 'No description added yet.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            Labels: {task.labels.length > 0 ? task.labels.join(' · ') : 'None'}
            {' · '}Estimate: <span className="font-mono tabular-nums">{task.estimatedHours}h</span>
            {' · '}Reporter: {memberMap.get(task.reporterId)?.name || 'Unknown'}
          </p>
        </div>

        {/* Subtasks */}
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Subtasks
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {completedSubtasks}/{task.subtasks.length} complete
            </span>
          </div>
          <div className="space-y-1.5">
            {task.subtasks.map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <button
                  type="button"
                  onClick={() => handleToggleSubtask(st.id)}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                >
                  <span
                    className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                      st.completed
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {st.completed && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className={`text-sm truncate ${
                      st.completed
                        ? 'line-through text-slate-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {st.title}
                  </span>
                </button>
                {canEditTask && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSubtask(st.id)}
                    aria-label="Remove subtask"
                    className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {canEditTask && (
            <form onSubmit={handleAddSubtask} className="flex gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add a subtask..."
                className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>
          )}
        </div>

        {/* Dependencies */}
        <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <GitBranch className="h-4 w-4 text-slate-400" />
              Predecessor Dependencies
            </h3>
            {blockers.length > 0 && (
              <span className="text-xs font-medium text-red-600 dark:text-red-400">
                Blocked by {blockers.map((b) => b.code).join(', ')}
              </span>
            )}
          </div>
          <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {candidateDependencies.map((dep) => {
              const linked = task.dependencyIds.includes(dep.id);
              return (
                <label
                  key={dep.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={linked}
                      disabled={!canManage}
                      onChange={() => handleToggleDependency(dep.id)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span className="font-mono text-xs text-slate-500 shrink-0">{dep.code}</span>
                    <span className="truncate text-slate-800 dark:text-slate-200">{dep.title}</span>
                  </span>
                  <span className="text-xs text-slate-500 shrink-0">{dep.status}</span>
                </label>
              );
            })}
            {candidateDependencies.length === 0 && (
              <p className="px-3 py-2.5 text-xs text-slate-500">
                No other tasks in this project yet.
              </p>
            )}
          </div>
        </div>

        {/* Attachments */}
        <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Paperclip className="h-4 w-4 text-slate-400" />
              Attachments ({task.attachments.length})
            </h3>
            {canEditTask && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Attach file'}
                </button>
              </>
            )}
          </div>
          {task.attachments.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {task.attachments.map((att) => (
                <div key={att.id} className="px-3 py-2 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-slate-800 dark:text-slate-200">{att.name}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                    {formatFileSize(att.sizeBytes)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No attachments uploaded yet.</p>
          )}
        </div>

        {/* Comments */}
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Comments ({comments.length})
          </h3>
          <div className="space-y-3 max-h-56 overflow-y-auto">
            {comments.map((cmt) => {
              const author = memberMap.get(cmt.authorId);
              return (
                <div key={cmt.id} className="flex items-start gap-2.5">
                  <Avatar name={author?.name || 'User'} avatarUrl={author?.avatarUrl} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {author?.name || 'Team member'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {formatRelativeTime(cmt.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {cmt.content}
                    </p>
                  </div>
                </div>
              );
            })}
            {comments.length === 0 && (
              <p className="text-xs text-slate-500">No comments yet. Mention teammates with @Name.</p>
            )}
          </div>
          <form onSubmit={handlePostComment} className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a comment or @mention a teammate..."
              className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <button
              type="submit"
              disabled={submittingComment || !commentText.trim()}
              className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              Post
            </button>
          </form>
        </div>

        {/* Footer actions */}
        {canManage && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={handleDelete}
              className="text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 inline-flex items-center gap-1.5"
            >
              <Trash2 className="h-4 w-4" />
              Delete task
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
