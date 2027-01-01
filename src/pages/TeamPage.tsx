import { useMemo, useState, type FormEvent } from 'react';
import { Mail, Plus, Trash2 } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { Modal } from '../components/Modal.tsx';
import { formatDate } from '../utils/format.ts';
import type { User, UserRole } from '../types/nexora.ts';

const ROLES: UserRole[] = ['Admin', 'Project Manager', 'Team Member'];

export function TeamPage() {
  const {
    workspace,
    workloads,
    globalSearch,
    isAdmin,
    canManage,
    user,
    inviteMember,
    changeMemberRole,
    removeMember,
  } = useNexora();

  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [profileMember, setProfileMember] = useState<User | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('Team Member');

  const workloadMap = useMemo(
    () => new Map(workloads.map((w) => [w.userId, w])),
    [workloads]
  );

  const filteredMembers = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return (workspace?.members || []).filter((m) => {
      if (roleFilter !== 'All' && m.role !== roleFilter) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.email.toLowerCase().includes(q) &&
        !m.jobTitle.toLowerCase().includes(q) &&
        !m.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace?.members, globalSearch, roleFilter]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const ok = await inviteMember({ email: inviteEmail.trim(), role: inviteRole });
    if (ok) {
      setInviteEmail('');
      setInviteRole('Team Member');
      setInviteOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 w-fit">
          {['All', ...ROLES].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                roleFilter === r
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer w-fit"
          >
            <Plus className="h-4 w-4" />
            Invite Member
          </button>
        )}
      </div>

      {/* Team Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredMembers.map((member) => {
          const wl = workloadMap.get(member.id);
          return (
            <div
              key={member.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4"
            >
              <button
                type="button"
                onClick={() => setProfileMember(member)}
                className="flex items-start gap-3.5 text-left cursor-pointer"
              >
                <Avatar name={member.name} avatarUrl={member.avatarUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                    {member.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                    {member.jobTitle}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {member.role} · {member.department}
                  </p>
                </div>
              </button>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>
                  {wl?.assigned || 0} tasks · {wl?.pending || 0} open · {wl?.completed || 0} done
                </span>
                <span
                  className={`font-semibold ${
                    wl?.status === 'Overloaded'
                      ? 'text-red-600 dark:text-red-400'
                      : wl?.status === 'Heavy'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {wl?.status || 'Available'}
                </span>
              </div>

              {isAdmin && member.id !== user?.id && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <select
                    value={member.role}
                    onChange={(e) => changeMemberRole(member.id, e.target.value as UserRole)}
                    aria-label={`Role for ${member.name}`}
                    className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeMember(member.id)}
                    aria-label={`Remove ${member.name}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pending Invitations */}
      {(workspace?.invitations || []).length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pending invitations
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(workspace?.invitations || []).map((inv) => (
              <div
                key={inv.id}
                className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="truncate text-slate-800 dark:text-slate-200">{inv.email}</span>
                </div>
                <span className="text-xs text-slate-500 shrink-0">
                  {inv.role} · {inv.status} · {formatDate(inv.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite team member"
        subtitle="Record an organization invitation with assigned role permissions."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email address</label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {ROLES.filter((r) => isAdmin || r !== 'Admin').map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Send invite
            </button>
          </div>
        </form>
      </Modal>

      {/* Member Profile Modal */}
      {profileMember && (
        <Modal
          open={Boolean(profileMember)}
          onClose={() => setProfileMember(null)}
          title={profileMember.name}
          subtitle={`${profileMember.jobTitle} · ${profileMember.department}`}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar name={profileMember.name} avatarUrl={profileMember.avatarUrl} size="xl" />
              <div className="text-sm space-y-1">
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  {profileMember.role}
                </p>
                <p className="text-slate-500 text-xs">{profileMember.email}</p>
                <p className="text-slate-500 text-xs">Joined {formatDate(profileMember.createdAt)}</p>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {profileMember.bio || 'No biography added yet.'}
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
