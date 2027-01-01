import { useState, type FormEvent } from 'react';
import { Database, Moon, Sun } from 'lucide-react';
import { useNexora } from '../context/NexoraContext.tsx';
import { Avatar } from '../components/Avatar.tsx';
import type { NotificationPrefs } from '../types/nexora.ts';

export function SettingsPage() {
  const {
    user,
    workspace,
    isAdmin,
    isDemo,
    storageMode,
    theme,
    setTheme,
    updateProfile,
    updateOrganization,
    changePassword,
  } = useNexora();

  // Profile
  const [name, setName] = useState(user?.name || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [bio, setBio] = useState(user?.bio || '');

  // Organization
  const [orgName, setOrgName] = useState(workspace?.organization.name || '');
  const [orgIndustry, setOrgIndustry] = useState(workspace?.organization.industry || '');
  const [orgWebsite, setOrgWebsite] = useState(workspace?.organization.website || '');
  const [orgDescription, setOrgDescription] = useState(workspace?.organization.description || '');

  // Notification prefs
  const [prefs, setPrefs] = useState<NotificationPrefs>(
    user?.notificationPrefs || {
      taskAssigned: true,
      deadlineChanged: true,
      taskCompleted: true,
      comments: true,
      projectUpdates: true,
      memberJoined: true,
    }
  );

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    updateProfile({ name: name.trim(), jobTitle: jobTitle.trim(), department: department.trim(), bio: bio.trim() });
  };

  const handleSaveOrg = (e: FormEvent) => {
    e.preventDefault();
    updateOrganization({
      name: orgName.trim(),
      industry: orgIndustry.trim(),
      website: orgWebsite.trim(),
      description: orgDescription.trim(),
    });
  };

  const handleTogglePref = (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    updateProfile({ notificationPrefs: next });
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 6) return;
    const ok = await changePassword(currentPassword, newPassword);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
    }
  };

  const storageDescription =
    storageMode === 'demo'
      ? 'Interactive Demo Mode (TechNova Solutions sample dataset held strictly in browser memory; real records are untouched).'
      : storageMode === 'mongodb'
        ? 'Connected to MongoDB Atlas via Mongoose.'
        : 'MONGODB_URI is not configured — using the local persistent server JSON store (.data/nexora-store.json). Set MONGODB_URI to connect MongoDB Atlas.';

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Storage transparency card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-3.5">
        <Database className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Data storage mode:{' '}
            {storageMode === 'mongodb'
              ? 'MongoDB Atlas'
              : storageMode === 'demo'
                ? 'Demo Mode'
                : 'Local persistent server store'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            {storageDescription}
          </p>
        </div>
      </section>

      {/* Profile */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center gap-4 mb-5">
          <Avatar name={user?.name || 'User'} avatarUrl={user?.avatarUrl} size="xl" />
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
              Profile settings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {user?.email} · {user?.role}
            </p>
          </div>
        </div>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Full name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Job title
              </label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Bio
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Save profile
          </button>
        </form>
      </section>

      {/* Organization Settings */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50 mb-4">
          Organization settings
        </h3>
        <form onSubmit={handleSaveOrg} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Organization name
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Industry
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={orgIndustry}
                onChange={(e) => setOrgIndustry(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-60"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Website
            </label>
            <input
              type="url"
              disabled={!isAdmin}
              value={orgWebsite}
              onChange={(e) => setOrgWebsite(e.target.value)}
              placeholder="https://example.com"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              disabled={!isAdmin}
              value={orgDescription}
              onChange={(e) => setOrgDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm disabled:opacity-60"
            />
          </div>
          {isAdmin && (
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              Save organization
            </button>
          )}
        </form>
      </section>

      {/* Theme & Notification Preferences */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Appearance
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`h-11 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer ${
                theme === 'light'
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="h-4 w-4" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`h-11 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer ${
                theme === 'dark'
                  ? 'border-blue-500 bg-blue-950/60 text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            Notification preferences
          </h3>
          {(
            [
              ['taskAssigned', 'Task assignments'],
              ['deadlineChanged', 'Deadline updates'],
              ['taskCompleted', 'Task completions'],
              ['comments', 'Task comments & mentions'],
              ['projectUpdates', 'Project status changes'],
              ['memberJoined', 'New team members'],
            ] as [keyof NotificationPrefs, string][]
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between text-sm cursor-pointer">
              <span className="text-slate-700 dark:text-slate-300">{label}</span>
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={() => handleTogglePref(key)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
            </label>
          ))}
        </section>
      </div>

      {/* Password Update */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50 mb-1">
          Security &amp; password
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          {isDemo
            ? 'Password updates are disabled in Demo Mode.'
            : 'Passwords are encrypted server-side with bcrypt.'}
        </p>
        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Current password
            </label>
            <input
              type="password"
              disabled={isDemo}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              New password
            </label>
            <input
              type="password"
              disabled={isDemo}
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm disabled:opacity-50"
            />
          </div>
          <button
            type="submit"
            disabled={isDemo || !currentPassword || newPassword.length < 6}
            className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            Update password
          </button>
        </form>
      </section>
    </div>
  );
}
