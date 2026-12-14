import { useEffect, useState } from 'react';
import { Building2, Check, KeyRound, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '../../app/useAuth';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { getApiErrorMessage } from '../../services/apiClient';

function getPasswordChecks(password) {
  return {
    minLength: password.length >= 8,
    hasLetter: /[A-Za-z]/.test(password),
    hasNumber: /\d/.test(password),
  };
}

export function SettingsPage() {
  const {
    user,
    workspace,
    updateProfile,
    updateWorkspaceName,
    changePassword,
    logoutAll,
  } = useAuth();

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ type: '', text: '' });

  // Workspace state
  const [workspaceName, setWorkspaceName] = useState(workspace?.name || '');
  const [workspaceSaving, setWorkspaceSaving] = useState(false);
  const [workspaceFeedback, setWorkspaceFeedback] = useState({ type: '', text: '' });

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState({ type: '', text: '' });

  // Logout all devices dialog
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  useEffect(() => {
    setWorkspaceName(workspace?.name || '');
  }, [workspace?.name]);

  const canEditWorkspace = user?.role === 'owner' || user?.role === 'admin';
  const pwChecks = getPasswordChecks(newPassword);
  const isNewPasswordValid =
    pwChecks.minLength && pwChecks.hasLetter && pwChecks.hasNumber;

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileFeedback({ type: '', text: '' });
    setProfileSaving(true);
    try {
      await updateProfile({ name: name.trim() });
      setProfileFeedback({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to update profile.'),
      });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleWorkspaceSubmit(event) {
    event.preventDefault();
    if (!canEditWorkspace) return;
    setWorkspaceFeedback({ type: '', text: '' });
    setWorkspaceSaving(true);
    try {
      await updateWorkspaceName({ name: workspaceName.trim() });
      setWorkspaceFeedback({ type: 'success', text: 'Workspace name updated.' });
    } catch (err) {
      setWorkspaceFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to update workspace.'),
      });
    } finally {
      setWorkspaceSaving(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordFeedback({ type: '', text: '' });

    if (!isNewPasswordValid) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password must be at least 8 characters and include a letter and a number.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setPasswordSaving(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        text: 'Password updated. All other sessions have been signed out.',
      });
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to change password.'),
      });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleConfirmLogoutAll() {
    if (loggingOutAll) return;
    setLoggingOutAll(true);
    try {
      await logoutAll();
    } finally {
      setLoggingOutAll(false);
      setLogoutAllOpen(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Settings"
        description="Manage your profile, workspace details, password, and active sessions."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Your personal account details">
              <span className="inline-flex items-center gap-2">
                <User className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Profile
              </span>
            </CardTitle>
            <Badge tone="indigo">{user?.role || 'owner'}</Badge>
          </CardHeader>
          <CardContent>
            {profileFeedback.text && (
              <div
                role={profileFeedback.type === 'error' ? 'alert' : 'status'}
                className={`mb-4 rounded-lg border px-3 py-2 text-xs font-medium ${
                  profileFeedback.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {profileFeedback.text}
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label htmlFor="settings-name" className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="settings-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="settings-email" className="block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="settings-email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" isLoading={profileSaving}>
                  Save profile
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Workspace Card */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Multi-tenant workspace identity">
              <span className="inline-flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Workspace
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {workspaceFeedback.text && (
              <div
                role={workspaceFeedback.type === 'error' ? 'alert' : 'status'}
                className={`mb-4 rounded-lg border px-3 py-2 text-xs font-medium ${
                  workspaceFeedback.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {workspaceFeedback.text}
              </div>
            )}

            <form onSubmit={handleWorkspaceSubmit} className="space-y-4">
              <div>
                <label htmlFor="settings-ws-name" className="block text-xs font-medium text-slate-700">
                  Workspace Name
                </label>
                <input
                  id="settings-ws-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={!canEditWorkspace}
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
                {!canEditWorkspace && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Only workspace owners or admins can rename the workspace.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="settings-ws-slug" className="block text-xs font-medium text-slate-700">
                  Workspace Slug
                </label>
                <input
                  id="settings-ws-slug"
                  type="text"
                  disabled
                  value={workspace?.slug || ''}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={!canEditWorkspace}
                  isLoading={workspaceSaving}
                >
                  Save workspace
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Change Password Card */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Updating your password signs out all other devices">
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                Change Password
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {passwordFeedback.text && (
              <div
                role={passwordFeedback.type === 'error' ? 'alert' : 'status'}
                className={`mb-4 rounded-lg border px-3 py-2 text-xs font-medium ${
                  passwordFeedback.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {passwordFeedback.text}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label htmlFor="settings-cur-pw" className="block text-xs font-medium text-slate-700">
                  Current Password
                </label>
                <input
                  id="settings-cur-pw"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
              </div>

              <div>
                <label htmlFor="settings-new-pw" className="block text-xs font-medium text-slate-700">
                  New Password
                </label>
                <input
                  id="settings-new-pw"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
                <ul className="mt-2 space-y-1 text-[11px]">
                  {[
                    { ok: pwChecks.minLength, label: 'At least 8 characters' },
                    { ok: pwChecks.hasLetter, label: 'Contains at least 1 letter' },
                    { ok: pwChecks.hasNumber, label: 'Contains at least 1 number' },
                  ].map((rule) => (
                    <li
                      key={rule.label}
                      className={`flex items-center gap-1.5 ${
                        rule.ok ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    >
                      <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <label htmlFor="settings-confirm-pw" className="block text-xs font-medium text-slate-700">
                  Confirm New Password
                </label>
                <input
                  id="settings-confirm-pw"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 block h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500/20"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" isLoading={passwordSaving}>
                  Update password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Session Management Card */}
        <Card>
          <CardHeader>
            <CardTitle subtitle="Revoke all active sessions across every browser and device">
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" aria-hidden="true" />
                Session Security
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600">
              If you suspect unauthorized access or used a shared device, sign out from
              all devices immediately. This revokes all refresh tokens and invalidates
              every active access token.
            </p>
            <div>
              <Button variant="danger" onClick={() => setLogoutAllOpen(true)}>
                Sign out from all devices
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        isOpen={logoutAllOpen}
        onClose={() => setLogoutAllOpen(false)}
        onConfirm={handleConfirmLogoutAll}
        title="Sign out from all devices?"
        description="Every active session, including this browser, will be signed out immediately."
        confirmLabel="Sign out all devices"
        isLoading={loggingOutAll}
      />
    </div>
  );
}
