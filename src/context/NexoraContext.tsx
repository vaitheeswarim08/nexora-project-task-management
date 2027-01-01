import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ActivityLog,
  Comment,
  Decision,
  Invitation,
  NotificationItem,
  NotificationPrefs,
  Organization,
  PriorityLevel,
  Project,
  ProjectStatus,
  Subtask,
  Task,
  TaskStatus,
  User,
  UserRole,
  WorkspaceSnapshot,
} from '../types/nexora.ts';
import { buildTechNovaDemoSnapshot } from '../data/demoData.ts';
import {
  api,
  extractApiError,
  HAS_EXTERNAL_API,
  IS_GITHUB_PAGES,
  setApiAuthToken,
  SOCKET_BASE_URL,
} from '../services/api.ts';
import {
  calculateProjectProgress,
  computeDashboardStats,
  computeMemberWorkloads,
  isTaskBlocked,
} from '../utils/risk.ts';
import { DEFAULT_PROJECT_TEMPLATES } from '../utils/templates.ts';
import { ToastContainer, type ToastMessage } from '../components/ToastContainer.tsx';

type ThemeMode = 'light' | 'dark';

interface NexoraContextValue {
  // Auth & mode
  user: User | null;
  token: string | null;
  isDemo: boolean;
  isAuthenticated: boolean;
  loading: boolean;
  storageMode: 'mongodb' | 'local-file' | 'demo';
  socketConnected: boolean;
  // Theme
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  // Workspace data
  workspace: WorkspaceSnapshot | null;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  // Derived metrics
  stats: ReturnType<typeof computeDashboardStats>;
  workloads: ReturnType<typeof computeMemberWorkloads>;
  unreadNotifications: number;
  // Notifications toast
  notifyToast: (type: ToastMessage['type'], message: string) => void;
  // Auth actions
  login: (email: string, password: string, rememberMe: boolean) => Promise<boolean>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    organizationName: string;
  }) => Promise<boolean>;
  enterDemo: () => void;
  exitDemo: () => void;
  logout: () => void;
  refreshWorkspace: () => Promise<void>;
  // Project CRUD
  createProject: (payload: {
    title: string;
    description: string;
    startDate: string;
    dueDate: string;
    priority: PriorityLevel;
    status: ProjectStatus;
    managerId: string;
    memberIds: string[];
    category: string;
    budget?: string;
  }) => Promise<Project | null>;
  createProjectFromTemplate: (
    templateId: string,
    customTitle?: string
  ) => Promise<Project | null>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<boolean>;
  deleteProject: (id: string) => Promise<boolean>;
  // Task CRUD
  createTask: (payload: {
    projectId: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: PriorityLevel;
    assigneeId: string;
    startDate: string;
    dueDate: string;
    labels: string[];
    subtasks: Subtask[];
    dependencyIds: string[];
    estimatedHours: number;
  }) => Promise<Task | null>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<boolean>;
  moveTaskStatus: (id: string, nextStatus: TaskStatus) => Promise<boolean>;
  deleteTask: (id: string) => Promise<boolean>;
  uploadAttachment: (taskId: string, file: File) => Promise<boolean>;
  // Comments
  addComment: (payload: { taskId?: string; projectId?: string; content: string }) => Promise<boolean>;
  // Decisions
  createDecision: (payload: {
    projectId: string;
    title: string;
    problem: string;
    solution: string;
    reasoning: string;
    decidedAt: string;
    impact: 'Low' | 'Medium' | 'High';
  }) => Promise<boolean>;
  deleteDecision: (id: string) => Promise<boolean>;
  // Members & Org
  inviteMember: (payload: { email: string; role: UserRole; name?: string }) => Promise<boolean>;
  changeMemberRole: (memberId: string, role: UserRole) => Promise<boolean>;
  removeMember: (memberId: string) => Promise<boolean>;
  updateOrganization: (patch: Partial<Organization>) => Promise<boolean>;
  updateProfile: (patch: {
    name?: string;
    jobTitle?: string;
    department?: string;
    bio?: string;
    notificationPrefs?: NotificationPrefs;
  }) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  // Notifications & automation
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  runDeadlineCheck: () => Promise<void>;
  // Role helpers
  canManage: boolean;
  isAdmin: boolean;
}

const NexoraContext = createContext<NexoraContextValue | null>(null);

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function syncProjectProgressLocal(projects: Project[], tasks: Task[], projectId: string): Project[] {
  return projects.map((p) => {
    if (p.id !== projectId) return p;
    return { ...p, progress: calculateProjectProgress(projectId, tasks), updatedAt: new Date().toISOString() };
  });
}

export function NexoraProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [storageMode, setStorageMode] = useState<'mongodb' | 'local-file' | 'demo'>('local-file');
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const socketRef = useRef<Socket | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('nexora-theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('nexora-theme', theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => setThemeState(mode), []);
  const toggleTheme = useCallback(
    () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    []
  );

  const notifyToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = makeLocalId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushDemoActivity = useCallback(
    (
      prev: WorkspaceSnapshot,
      entityType: ActivityLog['entityType'],
      entityId: string,
      action: string,
      summary: string
    ): ActivityLog[] => {
      const entry: ActivityLog = {
        id: makeLocalId('act'),
        organizationId: prev.organization.id,
        actorId: user?.id || 'u-alex',
        entityType,
        entityId,
        action,
        summary,
        createdAt: new Date().toISOString(),
      };
      return [entry, ...prev.activities].slice(0, 60);
    },
    [user?.id]
  );

  const refreshWorkspace = useCallback(async () => {
    if (!token || isDemo) return;
    setLoading(true);
    try {
      const { data } = await api.get<WorkspaceSnapshot & { storageMode: 'mongodb' | 'local-file' }>('/workspace');
      setWorkspace({
        organization: data.organization,
        members: data.members,
        projects: data.projects,
        tasks: data.tasks,
        comments: data.comments,
        notifications: data.notifications,
        activities: data.activities,
        decisions: data.decisions,
        templates: data.templates,
        invitations: data.invitations,
      });
      if (data.storageMode) setStorageMode(data.storageMode);
    } catch (err) {
      notifyToast('error', extractApiError(err, 'Unable to load workspace.'));
    } finally {
      setLoading(false);
    }
  }, [token, isDemo, notifyToast]);

  // Connect real Socket.io when authenticated in live backend mode
  useEffect(() => {
    if (!token || isDemo) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketConnected(false);
      return;
    }

    const socket = SOCKET_BASE_URL
      ? io(SOCKET_BASE_URL, {
          path: '/socket.io',
          auth: { token },
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 5,
        })
      : io({
          path: '/socket.io',
          auth: { token },
          transports: ['websocket', 'polling'],
          reconnectionAttempts: 5,
        });
    socketRef.current = socket;

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('notification:created', (notification: NotificationItem) => {
      setWorkspace((prev) => {
        if (!prev || prev.notifications.some((n) => n.id === notification.id)) return prev;
        return { ...prev, notifications: [notification, ...prev.notifications] };
      });
      notifyToast('info', notification.title);
    });

    socket.on('task:created', (task: Task) => {
      setWorkspace((prev) => {
        if (!prev || prev.tasks.some((t) => t.id === task.id)) return prev;
        const tasks = [task, ...prev.tasks];
        return { ...prev, tasks, projects: syncProjectProgressLocal(prev.projects, tasks, task.projectId) };
      });
    });

    socket.on('task:updated', (task: Task) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        const tasks = prev.tasks.map((t) => (t.id === task.id ? task : t));
        return { ...prev, tasks, projects: syncProjectProgressLocal(prev.projects, tasks, task.projectId) };
      });
    });

    socket.on('task:deleted', ({ id }: { id: string }) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        return { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) };
      });
    });

    socket.on('project:created', (project: Project) => {
      setWorkspace((prev) => {
        if (!prev || prev.projects.some((p) => p.id === project.id)) return prev;
        return { ...prev, projects: [project, ...prev.projects] };
      });
    });

    socket.on('project:updated', (project: Project) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        return { ...prev, projects: prev.projects.map((p) => (p.id === project.id ? project : p)) };
      });
    });

    socket.on('project:deleted', ({ id }: { id: string }) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          projects: prev.projects.filter((p) => p.id !== id),
          tasks: prev.tasks.filter((t) => t.projectId !== id),
        };
      });
    });

    socket.on('comment:created', (comment: Comment) => {
      setWorkspace((prev) => {
        if (!prev || prev.comments.some((c) => c.id === comment.id)) return prev;
        return { ...prev, comments: [...prev.comments, comment] };
      });
    });

    socket.on('activity:created', (activity: ActivityLog) => {
      setWorkspace((prev) => {
        if (!prev || prev.activities.some((a) => a.id === activity.id)) return prev;
        return { ...prev, activities: [activity, ...prev.activities].slice(0, 80) };
      });
    });

    socket.on('decision:created', (decision: Decision) => {
      setWorkspace((prev) => {
        if (!prev || prev.decisions.some((d) => d.id === decision.id)) return prev;
        return { ...prev, decisions: [decision, ...prev.decisions] };
      });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [token, isDemo, notifyToast]);

  // Fetch initial backend storage status when a backend server is available
  useEffect(() => {
    if (isDemo || (IS_GITHUB_PAGES && !HAS_EXTERNAL_API)) return;
    api
      .get<{ storageMode: 'mongodb' | 'local-file' }>('/health')
      .then(({ data }) => {
        if (data?.storageMode) setStorageMode(data.storageMode);
      })
      .catch(() => {
        // ignore offline check
      });
  }, [isDemo]);

  const login = useCallback(
    async (email: string, password: string, rememberMe: boolean): Promise<boolean> => {
      setLoading(true);
      try {
        const { data } = await api.post<{
          token: string;
          user: User;
          organization: Organization;
          storageMode: 'mongodb' | 'local-file';
        }>('/auth/login', { email, password, rememberMe });

        setApiAuthToken(data.token);
        setToken(data.token);
        setUser(data.user);
        setIsDemo(false);
        setStorageMode(data.storageMode);

        try {
          if (rememberMe) {
            window.localStorage.setItem('nexora-remembered-email', email.trim());
          } else {
            window.localStorage.removeItem('nexora-remembered-email');
          }
        } catch {
          // ignore
        }

        const ws = await api.get<WorkspaceSnapshot>('/workspace');
        setWorkspace(ws.data);
        notifyToast('success', `Welcome back, ${data.user.name}.`);
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to sign in.'));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [notifyToast]
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      organizationName: string;
    }): Promise<boolean> => {
      setLoading(true);
      try {
        const { data } = await api.post<{
          token: string;
          user: User;
          organization: Organization;
          storageMode: 'mongodb' | 'local-file';
        }>('/auth/register', payload);

        setApiAuthToken(data.token);
        setToken(data.token);
        setUser(data.user);
        setIsDemo(false);
        setStorageMode(data.storageMode);

        const ws = await api.get<WorkspaceSnapshot>('/workspace');
        setWorkspace(ws.data);
        notifyToast('success', `Workspace "${data.organization.name}" created.`);
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to create account.'));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [notifyToast]
  );

  const enterDemo = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    const snapshot = buildTechNovaDemoSnapshot();
    setWorkspace(snapshot);
    setUser(snapshot.members[0]); // Alex Johnson – Admin
    setIsDemo(true);
    setStorageMode('demo');
    setGlobalSearch('');
    notifyToast('info', 'Exploring TechNova Solutions in Demo Mode. Changes stay local.');
  }, [notifyToast]);

  const exitDemo = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
    setWorkspace(null);
    setIsDemo(false);
    setGlobalSearch('');
    setStorageMode('local-file');
  }, []);

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
    setWorkspace(null);
    setIsDemo(false);
    setGlobalSearch('');
    notifyToast('info', 'Signed out.');
  }, [notifyToast]);

  // PROJECT CRUD
  const createProject: NexoraContextValue['createProject'] = useCallback(
    async (payload) => {
      if (isDemo) {
        let created: Project | null = null;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const now = new Date().toISOString();
          created = {
            id: makeLocalId('prj'),
            organizationId: prev.organization.id,
            code: `TN-${String(prev.projects.length + 1).padStart(2, '0')}`,
            ...payload,
            memberIds: Array.from(new Set([payload.managerId, ...payload.memberIds])),
            progress: payload.status === 'Completed' ? 100 : 0,
            createdAt: now,
            updatedAt: now,
          };
          return {
            ...prev,
            projects: [created, ...prev.projects],
            activities: pushDemoActivity(
              prev,
              'project',
              created.id,
              'created',
              `Created project ${created.code}: ${created.title}`
            ),
          };
        });
        notifyToast('success', 'Demo project created.');
        return created;
      }
      try {
        const { data } = await api.post<{ project: Project }>('/projects', payload);
        setWorkspace((prev) =>
          prev && !prev.projects.some((p) => p.id === data.project.id)
            ? { ...prev, projects: [data.project, ...prev.projects] }
            : prev
        );
        notifyToast('success', `Project "${data.project.title}" created.`);
        return data.project;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to create project.'));
        return null;
      }
    },
    [isDemo, notifyToast, pushDemoActivity]
  );

  const createProjectFromTemplate: NexoraContextValue['createProjectFromTemplate'] = useCallback(
    async (templateId, customTitle) => {
      const tpl = DEFAULT_PROJECT_TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) {
        notifyToast('error', 'Template not found.');
        return null;
      }
      if (isDemo) {
        let created: Project | null = null;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const start = new Date();
          const due = new Date(start.getTime() + tpl.durationDays * 86_400_000);
          const now = start.toISOString();
          created = {
            id: makeLocalId('prj'),
            organizationId: prev.organization.id,
            code: `TN-${String(prev.projects.length + 1).padStart(2, '0')}`,
            title: customTitle?.trim() || tpl.name,
            description: tpl.description,
            startDate: now,
            dueDate: due.toISOString(),
            priority: tpl.recommendedPriority,
            status: 'Active',
            managerId: user?.id || 'u-alex',
            memberIds: [user?.id || 'u-alex'],
            progress: 0,
            category: tpl.category,
            createdAt: now,
            updatedAt: now,
          };
          const newTasks: Task[] = tpl.tasks.map((spec, idx) => ({
            id: makeLocalId(`tsk${idx}`),
            organizationId: prev.organization.id,
            projectId: created!.id,
            code: `TN-${prev.tasks.length + idx + 101}`,
            title: spec.title,
            description: spec.description,
            status: 'To Do',
            priority: spec.priority,
            assigneeId: user?.id || 'u-alex',
            reporterId: user?.id || 'u-alex',
            startDate: new Date(start.getTime() + spec.offsetDaysStart * 86_400_000).toISOString(),
            dueDate: new Date(start.getTime() + spec.offsetDaysDue * 86_400_000).toISOString(),
            labels: spec.labels,
            subtasks: spec.subtasks.map((s, sIdx) => ({
              id: makeLocalId(`st${sIdx}`),
              title: s,
              completed: false,
            })),
            dependencyIds: [],
            attachments: [],
            estimatedHours: 8,
            createdAt: now,
            updatedAt: now,
          }));
          return {
            ...prev,
            projects: [created, ...prev.projects],
            tasks: [...newTasks, ...prev.tasks],
            activities: pushDemoActivity(
              prev,
              'project',
              created.id,
              'created_from_template',
              `Created ${created.title} from template "${tpl.name}"`
            ),
          };
        });
        notifyToast('success', `Demo project created from "${tpl.name}".`);
        return created;
      }

      try {
        const { data } = await api.post<{ project: Project; tasks: Task[] }>(
          `/projects/from-template/${templateId}`,
          { title: customTitle }
        );
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                projects: [data.project, ...prev.projects.filter((p) => p.id !== data.project.id)],
                tasks: [...data.tasks, ...prev.tasks],
              }
            : prev
        );
        notifyToast('success', `Created "${data.project.title}" with ${data.tasks.length} tasks.`);
        return data.project;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to apply template.'));
        return null;
      }
    },
    [isDemo, notifyToast, pushDemoActivity, user?.id]
  );

  const updateProject: NexoraContextValue['updateProject'] = useCallback(
    async (id, patch) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const projects = prev.projects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
          );
          return {
            ...prev,
            projects,
            activities: pushDemoActivity(prev, 'project', id, 'updated', `Updated project details`),
          };
        });
        notifyToast('success', 'Demo project updated.');
        return true;
      }
      try {
        const { data } = await api.patch<{ project: Project }>(`/projects/${id}`, patch);
        setWorkspace((prev) =>
          prev
            ? { ...prev, projects: prev.projects.map((p) => (p.id === id ? data.project : p)) }
            : prev
        );
        notifyToast('success', 'Project saved.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to update project.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity]
  );

  const deleteProject: NexoraContextValue['deleteProject'] = useCallback(
    async (id) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            projects: prev.projects.filter((p) => p.id !== id),
            tasks: prev.tasks.filter((t) => t.projectId !== id),
            activities: pushDemoActivity(prev, 'project', id, 'deleted', 'Deleted a demo project'),
          };
        });
        notifyToast('success', 'Demo project removed.');
        return true;
      }
      try {
        await api.delete(`/projects/${id}`);
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                projects: prev.projects.filter((p) => p.id !== id),
                tasks: prev.tasks.filter((t) => t.projectId !== id),
              }
            : prev
        );
        notifyToast('success', 'Project deleted.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to delete project.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity]
  );

  // TASK CRUD
  const createTask: NexoraContextValue['createTask'] = useCallback(
    async (payload) => {
      if (isDemo) {
        let created: Task | null = null;
        setWorkspace((prev) => {
          if (!prev) return prev;
          const project = prev.projects.find((p) => p.id === payload.projectId);
          const now = new Date().toISOString();
          created = {
            id: makeLocalId('tsk'),
            organizationId: prev.organization.id,
            code: `${(project?.code || 'TN').split('-')[0]}-${prev.tasks.length + 101}`,
            reporterId: user?.id || 'u-alex',
            attachments: [],
            ...payload,
            createdAt: now,
            updatedAt: now,
          };
          const tasks = [created, ...prev.tasks];
          return {
            ...prev,
            tasks,
            projects: syncProjectProgressLocal(prev.projects, tasks, payload.projectId),
            activities: pushDemoActivity(
              prev,
              'task',
              created.id,
              'created',
              `Created task ${created.code}: ${created.title}`
            ),
          };
        });
        notifyToast('success', 'Demo task created.');
        return created;
      }
      try {
        const { data } = await api.post<{ task: Task }>('/tasks', payload);
        setWorkspace((prev) => {
          if (!prev || prev.tasks.some((t) => t.id === data.task.id)) return prev;
          const tasks = [data.task, ...prev.tasks];
          return {
            ...prev,
            tasks,
            projects: syncProjectProgressLocal(prev.projects, tasks, data.task.projectId),
          };
        });
        notifyToast('success', `Task ${data.task.code} created.`);
        return data.task;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to create task.'));
        return null;
      }
    },
    [isDemo, notifyToast, pushDemoActivity, user?.id]
  );

  const updateTask: NexoraContextValue['updateTask'] = useCallback(
    async (id, patch) => {
      if (isDemo) {
        let blockedMessage = '';
        setWorkspace((prev) => {
          if (!prev) return prev;
          const existing = prev.tasks.find((t) => t.id === id);
          if (!existing) return prev;

          if (patch.status && (patch.status === 'Completed' || patch.status === 'In Review')) {
            const deps = patch.dependencyIds ?? existing.dependencyIds;
            const blockers = isTaskBlocked({ ...existing, dependencyIds: deps }, prev.tasks);
            if (blockers.length > 0) {
              blockedMessage = `Blocked by incomplete predecessor${
                blockers.length > 1 ? 's' : ''
              }: ${blockers.map((b) => b.code).join(', ')}.`;
              return prev;
            }
          }

          const tasks = prev.tasks.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
          );
          const nextProjects = syncProjectProgressLocal(prev.projects, tasks, existing.projectId);
          const notifications =
            patch.status === 'Completed' && existing.status !== 'Completed'
              ? [
                  {
                    id: makeLocalId('ntf'),
                    organizationId: prev.organization.id,
                    userId: user?.id || 'u-alex',
                    type: 'task_completed' as const,
                    title: `Completed: ${existing.code}`,
                    message: `"${existing.title}" was moved to Completed.`,
                    link: '/kanban',
                    read: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...prev.notifications,
                ]
              : prev.notifications;

          return {
            ...prev,
            tasks,
            projects: nextProjects,
            notifications,
            activities:
              patch.status && patch.status !== existing.status
                ? pushDemoActivity(
                    prev,
                    'task',
                    id,
                    'moved',
                    `Moved ${existing.code} to ${patch.status}`
                  )
                : prev.activities,
          };
        });
        if (blockedMessage) {
          notifyToast('error', blockedMessage);
          return false;
        }
        return true;
      }

      try {
        const { data } = await api.patch<{ task: Task }>(`/tasks/${id}`, patch);
        setWorkspace((prev) => {
          if (!prev) return prev;
          const tasks = prev.tasks.map((t) => (t.id === id ? data.task : t));
          return {
            ...prev,
            tasks,
            projects: syncProjectProgressLocal(prev.projects, tasks, data.task.projectId),
          };
        });
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to update task.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity, user?.id]
  );

  const moveTaskStatus = useCallback(
    async (id: string, nextStatus: TaskStatus) => {
      const ok = await updateTask(id, { status: nextStatus });
      if (ok && isDemo) {
        notifyToast('success', `Moved task to ${nextStatus}.`);
      }
      return ok;
    },
    [updateTask, isDemo, notifyToast]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const target = prev.tasks.find((t) => t.id === id);
          if (!target) return prev;
          const tasks = prev.tasks.filter((t) => t.id !== id);
          return {
            ...prev,
            tasks,
            projects: syncProjectProgressLocal(prev.projects, tasks, target.projectId),
            activities: pushDemoActivity(prev, 'task', id, 'deleted', `Deleted task ${target.code}`),
          };
        });
        notifyToast('success', 'Demo task deleted.');
        return true;
      }
      try {
        await api.delete(`/tasks/${id}`);
        setWorkspace((prev) => {
          if (!prev) return prev;
          const target = prev.tasks.find((t) => t.id === id);
          const tasks = prev.tasks.filter((t) => t.id !== id);
          return {
            ...prev,
            tasks,
            projects: target
              ? syncProjectProgressLocal(prev.projects, tasks, target.projectId)
              : prev.projects,
          };
        });
        notifyToast('success', 'Task deleted.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to delete task.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity]
  );

  const uploadAttachment = useCallback(
    async (taskId: string, file: File) => {
      if (isDemo) {
        const attachment = {
          id: makeLocalId('att'),
          taskId,
          organizationId: 'org-technova',
          name: file.name,
          url: '#demo-file',
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          uploadedById: user?.id || 'u-alex',
          createdAt: new Date().toISOString(),
        };
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, attachments: [...t.attachments, attachment] } : t
            ),
          };
        });
        notifyToast('success', `Attached "${file.name}" in Demo Mode.`);
        return true;
      }

      try {
        const formData = new FormData();
        formData.append('file', file);
        const { data } = await api.post<{ task: Task }>(`/tasks/${taskId}/attachments`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setWorkspace((prev) =>
          prev ? { ...prev, tasks: prev.tasks.map((t) => (t.id === taskId ? data.task : t)) } : prev
        );
        notifyToast('success', `Uploaded "${file.name}".`);
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to upload attachment.'));
        return false;
      }
    },
    [isDemo, notifyToast, user?.id]
  );

  // COMMENTS
  const addComment: NexoraContextValue['addComment'] = useCallback(
    async (payload) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const comment: Comment = {
            id: makeLocalId('cmt'),
            organizationId: prev.organization.id,
            taskId: payload.taskId,
            projectId: payload.projectId,
            authorId: user?.id || 'u-alex',
            content: payload.content,
            mentions: prev.members
              .filter((m) => payload.content.toLowerCase().includes(`@${m.name.toLowerCase()}`))
              .map((m) => m.id),
            createdAt: new Date().toISOString(),
          };
          return {
            ...prev,
            comments: [...prev.comments, comment],
            activities: pushDemoActivity(
              prev,
              payload.taskId ? 'task' : 'project',
              payload.taskId || payload.projectId || '',
              'commented',
              `Posted a comment`
            ),
          };
        });
        notifyToast('success', 'Comment posted.');
        return true;
      }
      try {
        const { data } = await api.post<{ comment: Comment }>('/comments', payload);
        setWorkspace((prev) =>
          prev && !prev.comments.some((c) => c.id === data.comment.id)
            ? { ...prev, comments: [...prev.comments, data.comment] }
            : prev
        );
        notifyToast('success', 'Comment posted.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to post comment.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity, user?.id]
  );

  // DECISIONS
  const createDecision: NexoraContextValue['createDecision'] = useCallback(
    async (payload) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const decision: Decision = {
            id: makeLocalId('dec'),
            organizationId: prev.organization.id,
            decidedById: user?.id || 'u-alex',
            ...payload,
            createdAt: new Date().toISOString(),
          };
          return {
            ...prev,
            decisions: [decision, ...prev.decisions],
            activities: pushDemoActivity(
              prev,
              'decision',
              decision.id,
              'recorded',
              `Recorded decision: ${decision.title}`
            ),
          };
        });
        notifyToast('success', 'Decision logged in Demo Mode.');
        return true;
      }
      try {
        const { data } = await api.post<{ decision: Decision }>('/decisions', payload);
        setWorkspace((prev) =>
          prev && !prev.decisions.some((d) => d.id === data.decision.id)
            ? { ...prev, decisions: [data.decision, ...prev.decisions] }
            : prev
        );
        notifyToast('success', 'Decision saved.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to record decision.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity, user?.id]
  );

  const deleteDecision = useCallback(
    async (id: string) => {
      if (isDemo) {
        setWorkspace((prev) =>
          prev ? { ...prev, decisions: prev.decisions.filter((d) => d.id !== id) } : prev
        );
        notifyToast('success', 'Demo decision removed.');
        return true;
      }
      try {
        await api.delete(`/decisions/${id}`);
        setWorkspace((prev) =>
          prev ? { ...prev, decisions: prev.decisions.filter((d) => d.id !== id) } : prev
        );
        notifyToast('success', 'Decision removed.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to remove decision.'));
        return false;
      }
    },
    [isDemo, notifyToast]
  );

  // MEMBERS & ORG
  const inviteMember: NexoraContextValue['inviteMember'] = useCallback(
    async (payload) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          const invitation: Invitation = {
            id: makeLocalId('inv'),
            organizationId: prev.organization.id,
            email: payload.email,
            role: payload.role,
            invitedById: user?.id || 'u-alex',
            status: 'Pending',
            createdAt: new Date().toISOString(),
          };
          return {
            ...prev,
            invitations: [invitation, ...prev.invitations],
            activities: pushDemoActivity(
              prev,
              'member',
              invitation.id,
              'invited',
              `Invited ${payload.email} as ${payload.role}`
            ),
          };
        });
        notifyToast('success', `Demo invitation recorded for ${payload.email}.`);
        return true;
      }
      try {
        const { data } = await api.post<{ invitation: Invitation }>('/members/invite', payload);
        setWorkspace((prev) =>
          prev ? { ...prev, invitations: [data.invitation, ...prev.invitations] } : prev
        );
        notifyToast('success', `Invitation sent to ${payload.email}.`);
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to invite member.'));
        return false;
      }
    },
    [isDemo, notifyToast, pushDemoActivity, user?.id]
  );

  const changeMemberRole: NexoraContextValue['changeMemberRole'] = useCallback(
    async (memberId, role) => {
      if (isDemo) {
        setWorkspace((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            members: prev.members.map((m) => (m.id === memberId ? { ...m, role } : m)),
          };
        });
        notifyToast('success', `Demo role updated to ${role}.`);
        return true;
      }
      try {
        const { data } = await api.patch<{ member: User }>(`/members/${memberId}/role`, { role });
        setWorkspace((prev) =>
          prev
            ? {
                ...prev,
                members: prev.members.map((m) => (m.id === memberId ? data.member : m)),
              }
            : prev
        );
        notifyToast('success', `Updated role to ${role}.`);
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to change role.'));
        return false;
      }
    },
    [isDemo, notifyToast]
  );

  const removeMember = useCallback(
    async (memberId: string) => {
      if (isDemo) {
        setWorkspace((prev) =>
          prev ? { ...prev, members: prev.members.filter((m) => m.id !== memberId) } : prev
        );
        notifyToast('success', 'Demo member removed.');
        return true;
      }
      try {
        await api.delete(`/members/${memberId}`);
        setWorkspace((prev) =>
          prev ? { ...prev, members: prev.members.filter((m) => m.id !== memberId) } : prev
        );
        notifyToast('success', 'Member removed.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to remove member.'));
        return false;
      }
    },
    [isDemo, notifyToast]
  );

  const updateOrganization: NexoraContextValue['updateOrganization'] = useCallback(
    async (patch) => {
      if (isDemo) {
        setWorkspace((prev) =>
          prev ? { ...prev, organization: { ...prev.organization, ...patch } } : prev
        );
        notifyToast('success', 'Demo organization settings updated.');
        return true;
      }
      try {
        const { data } = await api.patch<{ organization: Organization }>('/organization', patch);
        setWorkspace((prev) => (prev ? { ...prev, organization: data.organization } : prev));
        notifyToast('success', 'Organization updated.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to update organization.'));
        return false;
      }
    },
    [isDemo, notifyToast]
  );

  const updateProfile: NexoraContextValue['updateProfile'] = useCallback(
    async (patch) => {
      if (isDemo) {
        setUser((prev) => (prev ? { ...prev, ...patch } : prev));
        setWorkspace((prev) =>
          prev && user
            ? {
                ...prev,
                members: prev.members.map((m) => (m.id === user.id ? { ...m, ...patch } : m)),
              }
            : prev
        );
        notifyToast('success', 'Demo profile updated.');
        return true;
      }
      try {
        const { data } = await api.patch<{ user: User }>('/auth/profile', patch);
        setUser(data.user);
        setWorkspace((prev) =>
          prev
            ? { ...prev, members: prev.members.map((m) => (m.id === data.user.id ? data.user : m)) }
            : prev
        );
        notifyToast('success', 'Profile saved.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to update profile.'));
        return false;
      }
    },
    [isDemo, notifyToast, user]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (isDemo) {
        notifyToast('info', 'Password changes are disabled in Demo Mode.');
        return false;
      }
      try {
        await api.post('/auth/change-password', { currentPassword, newPassword });
        notifyToast('success', 'Password updated successfully.');
        return true;
      } catch (err) {
        notifyToast('error', extractApiError(err, 'Unable to update password.'));
        return false;
      }
    },
    [isDemo, notifyToast]
  );

  // NOTIFICATIONS
  const markNotificationRead = useCallback(
    async (id: string) => {
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
            }
          : prev
      );
      if (!isDemo) {
        try {
          await api.patch(`/notifications/${id}/read`);
        } catch {
          // ignore
        }
      }
    },
    [isDemo]
  );

  const markAllNotificationsRead = useCallback(async () => {
    setWorkspace((prev) =>
      prev ? { ...prev, notifications: prev.notifications.map((n) => ({ ...n, read: true })) } : prev
    );
    if (!isDemo) {
      try {
        await api.post('/notifications/read-all');
      } catch {
        // ignore
      }
    }
    notifyToast('success', 'All notifications marked as read.');
  }, [isDemo, notifyToast]);

  const runDeadlineCheck = useCallback(async () => {
    if (isDemo) {
      const overdue = (workspace?.tasks || []).filter(
        (t) => t.status !== 'Completed' && new Date(t.dueDate).getTime() < Date.now()
      );
      notifyToast(
        'info',
        `Rule check complete: ${overdue.length} overdue task${overdue.length === 1 ? '' : 's'} flagged in Demo Mode.`
      );
      return;
    }
    try {
      const { data } = await api.post<{
        overdueCount: number;
        dueSoonCount: number;
        alertsCreated: number;
      }>('/automations/deadline-check');
      notifyToast(
        'success',
        `Checked deadlines: ${data.overdueCount} overdue, ${data.dueSoonCount} due soon, ${data.alertsCreated} alerts sent.`
      );
      await refreshWorkspace();
    } catch (err) {
      notifyToast('error', extractApiError(err, 'Unable to run deadline check.'));
    }
  }, [isDemo, workspace?.tasks, notifyToast, refreshWorkspace]);

  const stats = useMemo(
    () =>
      computeDashboardStats(
        workspace?.projects || [],
        workspace?.tasks || [],
        workspace?.members || []
      ),
    [workspace?.projects, workspace?.tasks, workspace?.members]
  );

  const workloads = useMemo(
    () => computeMemberWorkloads(workspace?.members || [], workspace?.tasks || []),
    [workspace?.members, workspace?.tasks]
  );

  const unreadNotifications = useMemo(
    () => (workspace?.notifications || []).filter((n) => !n.read).length,
    [workspace?.notifications]
  );

  const isAdmin = user?.role === 'Admin';
  const canManage = user?.role === 'Admin' || user?.role === 'Project Manager';

  const value: NexoraContextValue = {
    user,
    token,
    isDemo,
    isAuthenticated: Boolean(user && workspace),
    loading,
    storageMode,
    socketConnected,
    theme,
    toggleTheme,
    setTheme,
    workspace,
    globalSearch,
    setGlobalSearch,
    stats,
    workloads,
    unreadNotifications,
    notifyToast,
    login,
    register,
    enterDemo,
    exitDemo,
    logout,
    refreshWorkspace,
    createProject,
    createProjectFromTemplate,
    updateProject,
    deleteProject,
    createTask,
    updateTask,
    moveTaskStatus,
    deleteTask,
    uploadAttachment,
    addComment,
    createDecision,
    deleteDecision,
    inviteMember,
    changeMemberRole,
    removeMember,
    updateOrganization,
    updateProfile,
    changePassword,
    markNotificationRead,
    markAllNotificationsRead,
    runDeadlineCheck,
    canManage,
    isAdmin,
  };

  return (
    <NexoraContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </NexoraContext.Provider>
  );
}

export function useNexora(): NexoraContextValue {
  const ctx = useContext(NexoraContext);
  if (!ctx) throw new Error('useNexora must be used inside NexoraProvider.');
  return ctx;
}
