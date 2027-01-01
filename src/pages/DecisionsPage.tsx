import { useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Modal } from '../components/Modal.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { formatDate } from '../utils/format.ts';

export function DecisionsPage() {
  const { workspace, canManage, createDecision, deleteDecision } = useNexora();
  const [projectFilter, setProjectFilter] = useState('All');
  const [createOpen, setCreateOpen] = useState(false);

  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState('');
  const [solution, setSolution] = useState('');
  const [reasoning, setReasoning] = useState('');
  const [impact, setImpact] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [decidedAt, setDecidedAt] = useState(() => new Date().toISOString().slice(0, 10));

  const memberMap = useMemo(
    () => new Map((workspace?.members || []).map((m) => [m.id, m])),
    [workspace?.members]
  );
  const projectMap = useMemo(
    () => new Map((workspace?.projects || []).map((p) => [p.id, p])),
    [workspace?.projects]
  );

  const decisions = useMemo(
    () =>
      (workspace?.decisions || []).filter(
        (d) => projectFilter === 'All' || d.projectId === projectFilter
      ),
    [workspace?.decisions, projectFilter]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const targetProject = projectId || workspace?.projects[0]?.id;
    if (!targetProject || !title.trim() || !problem.trim() || !solution.trim()) return;
    const ok = await createDecision({
      projectId: targetProject,
      title: title.trim(),
      problem: problem.trim(),
      solution: solution.trim(),
      reasoning: reasoning.trim(),
      decidedAt: new Date(decidedAt).toISOString(),
      impact,
    });
    if (ok) {
      setTitle('');
      setProblem('');
      setSolution('');
      setReasoning('');
      setCreateOpen(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter decisions by project"
          className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium w-fit"
        >
          <option value="All">All projects</option>
          {(workspace?.projects || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            setProjectId(workspace?.projects[0]?.id || '');
            setCreateOpen(true);
          }}
          className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap w-fit cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Record Decision
        </button>
      </div>

      <div className="space-y-4">
        {decisions.map((decision) => {
          const author = memberMap.get(decision.decidedById);
          const project = projectMap.get(decision.projectId);
          return (
            <article
              key={decision.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {project ? `${project.code} · ${project.title}` : 'Organization'} ·{' '}
                    <span className="font-mono tabular-nums">{formatDate(decision.decidedAt)}</span> ·{' '}
                    <span
                      className={`font-semibold ${
                        decision.impact === 'High'
                          ? 'text-red-600 dark:text-red-400'
                          : decision.impact === 'Medium'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {decision.impact} impact
                    </span>
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {decision.title}
                  </h3>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => deleteDecision(decision.id)}
                    aria-label="Delete decision"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-1">Problem</h4>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {decision.problem}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-1">Selected solution</h4>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {decision.solution}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 mb-1">Reasoning</h4>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {decision.reasoning || '—'}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2 text-xs text-slate-500">
                <Avatar name={author?.name || 'User'} avatarUrl={author?.avatarUrl} size="xs" />
                <span>Recorded by {author?.name || 'Team member'}</span>
              </div>
            </article>
          );
        })}

        {decisions.length === 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center space-y-2">
            <BookOpen className="h-6 w-6 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No decisions logged yet
            </p>
            <p className="text-xs text-slate-500">
              Capture architectural, product, and timeline decisions with context for future reference.
            </p>
          </div>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record a project decision"
        subtitle="Preserve the context, alternatives, and rationale behind important calls."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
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
              <label className="block text-sm font-medium mb-1">Impact level</label>
              <select
                value={impact}
                onChange={(e) => setImpact(e.target.value as 'Low' | 'Medium' | 'High')}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Decision title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Standardize API pagination on cursor tokens"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Problem statement</label>
            <textarea
              rows={2}
              required
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Selected solution</label>
            <textarea
              rows={2}
              required
              value={solution}
              onChange={(e) => setSolution(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Reasoning</label>
            <textarea
              rows={2}
              value={reasoning}
              onChange={(e) => setReasoning(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Decision date</label>
            <input
              type="date"
              required
              value={decidedAt}
              onChange={(e) => setDecidedAt(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-mono"
            />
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
              Save decision
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
