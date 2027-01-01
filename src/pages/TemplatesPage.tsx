import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckSquare, Clock } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Modal } from '../components/Modal.tsx';
import type { ProjectTemplate } from '../types/nexora.ts';

export function TemplatesPage() {
  const { workspace, canManage, createProjectFromTemplate } = useNexora();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<ProjectTemplate | null>(null);
  const [customTitle, setCustomTitle] = useState('');

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const project = await createProjectFromTemplate(selected.id, customTitle.trim() || undefined);
    if (project) {
      setSelected(null);
      setCustomTitle('');
      navigate('/projects');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-50">
          Reusable project templates
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Launch a structured project complete with pre-built tasks, subtasks, and realistic timelines.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {(workspace?.templates || []).map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <p className="text-xs text-slate-500">
                {tpl.category} · {tpl.recommendedPriority} priority
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                {tpl.name}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {tpl.description}
              </p>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <CheckSquare className="h-3.5 w-3.5" />
                  {tpl.tasks.length} tasks
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {tpl.durationDays} days
                </span>
              </div>

              <button
                type="button"
                disabled={!canManage}
                onClick={() => {
                  setSelected(tpl);
                  setCustomTitle(`${tpl.name} — Q1`);
                }}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                Use template
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <Modal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          title={`Create from "${selected.name}"`}
          subtitle={`${selected.tasks.length} starter tasks · ${selected.durationDays}-day timeline`}
        >
          <form onSubmit={handleApply} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Project name</label>
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Included starter tasks</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-52 overflow-y-auto">
                {selected.tasks.map((task, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                    <span className="text-slate-800 dark:text-slate-200 truncate">{task.title}</span>
                    <span className="text-xs font-mono text-slate-500 shrink-0">
                      Day {task.offsetDaysStart + 1}–{task.offsetDaysDue}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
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
      )}
    </div>
  );
}
