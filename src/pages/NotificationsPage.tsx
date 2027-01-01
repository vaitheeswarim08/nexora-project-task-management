import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { formatRelativeTime } from '../utils/format.ts';

export function NotificationsPage() {
  const {
    workspace,
    markNotificationRead,
    markAllNotificationsRead,
    runDeadlineCheck,
    canManage,
    socketConnected,
    isDemo,
  } = useNexora();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(() => {
    const list = workspace?.notifications || [];
    return filter === 'unread' ? list.filter((n) => !n.read) : list;
  }, [workspace?.notifications, filter]);

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All ({workspace?.notifications.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                filter === 'unread'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Unread ({(workspace?.notifications || []).filter((n) => !n.read).length})
            </button>
          </div>
          <span className="text-xs text-slate-500">
            {isDemo
              ? 'Demo sample feed'
              : socketConnected
                ? 'Live updates connected'
                : 'REST sync fallback active'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {canManage && (
            <button
              type="button"
              onClick={runDeadlineCheck}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Check deadlines
            </button>
          )}
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {items.map((item) => (
          <div
            key={item.id}
            className={`px-5 py-4 flex items-start justify-between gap-4 ${
              !item.read ? 'bg-blue-50/45 dark:bg-blue-950/20' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => {
                markNotificationRead(item.id);
                if (item.link) navigate(item.link);
              }}
              className="flex items-start gap-3 text-left flex-1 min-w-0"
            >
              <Bell
                className={`h-4 w-4 mt-0.5 shrink-0 ${
                  item.type === 'risk_alert'
                    ? 'text-red-600 dark:text-red-400'
                    : !item.read
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{item.message}</p>
                <p className="text-xs font-mono tabular-nums text-slate-400 mt-1">
                  {formatRelativeTime(item.createdAt)} · {item.read ? 'Read' : 'Unread'}
                </p>
              </div>
            </button>
            {!item.read && (
              <button
                type="button"
                onClick={() => markNotificationRead(item.id)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Mark read
              </button>
            )}
          </div>
        ))}
        {items.length === 0 && (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No notifications to display.
          </div>
        )}
      </div>
    </div>
  );
}
