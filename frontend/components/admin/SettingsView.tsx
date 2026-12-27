'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { errorMessage, toast } from '../../lib/toast';
import { api } from './adminApi';
import { Field, PasswordInput } from './adminUi';
import { Badge, Modal, formatDate } from './table';
import { PermissionPicker, hasPermission, permissionSummary, type AdminPermissions } from './adminPermissions';
import { confirmAction } from '../../lib/confirm';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type Profile = { id: number; name: string; email: string; phone: string | null; permissions: AdminPermissions; sessions: number; created_at: string | null };
type AdminUser = { id: number; name: string; email: string; permissions: AdminPermissions; created_at: string | null };
type PaystackSettings = { public_key: string; secret_key: string; secret_key_set: boolean };
type PushSettings = { public_key: string; subject: string };
type SettingsTab = 'profile' | 'password' | 'paystack' | 'push' | 'sessions' | 'team';

const PASSWORD_HINT = 'At least 10 characters with letters and numbers.';
const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'password', label: 'Password' },
  { id: 'paystack', label: 'Paystack' },
  { id: 'push', label: 'Push notifications' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'team', label: 'Admin team' },
];

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div><h2 className="text-base font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div>
      <div>{children}</div>
    </Card>
  );
}

/** The signed-in admin's profile, password, sessions and the admin team. */
export function SettingsView({ onProfileChange }: { onProfileChange?: (profile: Profile) => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [details, setDetails] = useState({ name: '', email: '', phone: '' });
  const [passwords, setPasswords] = useState({ current_password: '', password: '', password_confirmation: '' });
  const [paystack, setPaystack] = useState<PaystackSettings | null>(null);
  const [push, setPush] = useState<PushSettings | null>(null);
  const [adding, setAdding] = useState(false);
  const [newAdmin, setNewAdmin] = useState<{ name: string; email: string; password: string; permissions: AdminPermissions }>({ name: '', email: '', password: '', permissions: [] });
  const [editingAccess, setEditingAccess] = useState<{ admin: AdminUser; permissions: AdminPermissions } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const load = useCallback(async () => {
    try {
      const data = await api('/admin/account');
      setProfile(data.admin); setAdmins(data.admins);
      setDetails({ name: data.admin.name, email: data.admin.email, phone: data.admin.phone ?? '' });
    } catch (error) { toast.error(errorMessage(error, 'Could not load your account.')); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const isSuper = profile?.permissions === null;
  const canPaystack = profile ? hasPermission(profile.permissions, 'finance') : false;
  const tabs = SETTINGS_TABS.filter((tab) => (tab.id !== 'paystack' || canPaystack) && (tab.id !== 'team' || isSuper) && (tab.id !== 'push' || isSuper));

  const loadPaystack = useCallback(async () => {
    try {
      const data = await api('/admin/settings/paystack');
      setPaystack({ ...data.settings, secret_key: '' });
    } catch (error) { toast.error(errorMessage(error, 'Could not load Paystack settings.')); }
  }, []);
  useEffect(() => { if (canPaystack) void loadPaystack(); }, [canPaystack, loadPaystack]);

  const loadPush = useCallback(async () => {
    try {
      const data = await api('/admin/settings/push');
      setPush(data.settings);
    } catch (error) { toast.error(errorMessage(error, 'Could not load push settings.')); }
  }, []);
  useEffect(() => { if (isSuper) void loadPush(); }, [isSuper, loadPush]);

  const run = async (key: string, action: () => Promise<void>) => { setBusy(key); try { await action(); } finally { setBusy(null); } };

  const saveProfile = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void run('profile', async () => {
    try { const data = await api('/admin/account', { method: 'PUT', body: JSON.stringify({ ...details, phone: details.phone || null }) }); setProfile(data.admin); onProfileChange?.(data.admin); toast.success(data.message); } catch (error) { toast.error(errorMessage(error, 'Could not save your profile.')); }
  }); };

  const savePassword = (event: FormEvent<HTMLFormElement>) => { event.preventDefault();
    if (passwords.password !== passwords.password_confirmation) { toast.warning('The new passwords do not match.'); return; }
    void run('password', async () => {
      try { const data = await api('/admin/account/password', { method: 'PUT', body: JSON.stringify(passwords) }); setPasswords({ current_password: '', password: '', password_confirmation: '' }); toast.success(data.message); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not change your password.')); }
    });
  };

  const savePaystack = (event: FormEvent<HTMLFormElement>) => { event.preventDefault();
    void run('paystack', async () => {
      try {
        const data = await api('/admin/settings/paystack', { method: 'PUT', body: JSON.stringify({ public_key: paystack?.public_key || null, secret_key: paystack?.secret_key || null }) });
        setPaystack({ ...data.settings, secret_key: '' });
        toast.success(data.message);
      } catch (error) { toast.error(errorMessage(error, 'Could not save Paystack settings.')); }
    });
  };

  const savePush = (event: FormEvent<HTMLFormElement>) => { event.preventDefault();
    if (!push) return;
    void run('push', async () => {
      try {
        const data = await api('/admin/settings/push', { method: 'PUT', body: JSON.stringify({ subject: push.subject || null }) });
        setPush(data.settings);
        toast.success(data.message);
      } catch (error) { toast.error(errorMessage(error, 'Could not save push settings.')); }
    });
  };

  const signOutOthers = () => void run('sessions', async () => {
    try { const data = await api('/admin/account/sign-out-others', { method: 'POST' }); toast.success(data.message); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not sign out other sessions.')); }
  });

  const addAdmin = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void run('admin', async () => {
    if (newAdmin.permissions !== null && newAdmin.permissions.length === 0) { toast.warning('Choose at least one area, or give full access.'); return; }
    try { const data = await api('/admin/admins', { method: 'POST', body: JSON.stringify(newAdmin) }); toast.success(data.message); setNewAdmin({ name: '', email: '', password: '', permissions: [] }); setAdding(false); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not add the admin.')); }
  }); };

  const saveAccess = () => {
    if (!editingAccess) return;
    if (editingAccess.permissions !== null && editingAccess.permissions.length === 0) { toast.warning('Choose at least one area, or give full access.'); return; }
    void run('access', async () => {
      try { const data = await api(`/admin/admins/${editingAccess.admin.id}`, { method: 'PATCH', body: JSON.stringify({ permissions: editingAccess.permissions }) }); toast.success(data.message); setEditingAccess(null); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not update access.')); }
    });
  };

  const removeAdmin = async (admin: AdminUser) => {
    if (!(await confirmAction({ title: `Remove admin access for ${admin.name}?`, description: 'They will be signed out.', action: 'Remove access' }))) return;
    void run(`remove-${admin.id}`, async () => {
      try { const data = await api(`/admin/admins/${admin.id}`, { method: 'DELETE' }); toast.success(data.message); await load(); } catch (error) { toast.error(errorMessage(error, 'Could not remove admin access.')); }
    });
  };

  if (!profile) return <Skeleton className="h-64" />;

  return (
    <div className="grid grid-cols-1 gap-5">
      <Tabs value={activeTab} onValueChange={(tab) => setActiveTab(tab as SettingsTab)} className="min-w-0"><TabsList className="no-scrollbar h-11 max-w-full justify-start overflow-x-auto" aria-label="Settings sections">{tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id} className="h-9">{tab.label}</TabsTrigger>)}</TabsList></Tabs>

      {activeTab === 'profile' && <Section title="Profile" description="Your name and the email you sign in with.">
        <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
          <Field title="Full name"><Input required value={details.name} onChange={(event) => setDetails({ ...details, name: event.target.value })} /></Field>
          <Field title="Phone"><Input value={details.phone} onChange={(event) => setDetails({ ...details, phone: event.target.value })} /></Field>
          <Field title="Email (sign-in)" className="sm:col-span-2"><Input required type="email" value={details.email} onChange={(event) => setDetails({ ...details, email: event.target.value })} /></Field>
          <div className="sm:col-span-2"><Button type="submit" disabled={busy === 'profile'}>{busy === 'profile' ? 'Saving…' : 'Save profile'}</Button></div>
        </form>
      </Section>}

      {activeTab === 'password' && <Section title="Password" description={`${PASSWORD_HINT} Changing it signs you out everywhere.`}>
        <form onSubmit={savePassword} className="grid gap-4 sm:grid-cols-2">
          <Field title="Current password" className="sm:col-span-2"><PasswordInput required autoComplete="current-password" value={passwords.current_password} onChange={(event) => setPasswords({ ...passwords, current_password: event.target.value })} /></Field>
          <Field title="New password"><PasswordInput required minLength={10} autoComplete="new-password" value={passwords.password} onChange={(event) => setPasswords({ ...passwords, password: event.target.value })} /></Field>
          <Field title="Confirm new password"><PasswordInput required minLength={10} autoComplete="new-password" value={passwords.password_confirmation} onChange={(event) => setPasswords({ ...passwords, password_confirmation: event.target.value })} /></Field>
          <div className="sm:col-span-2"><Button type="submit" disabled={busy === 'password'}>{busy === 'password' ? 'Changing…' : 'Change password'}</Button></div>
        </form>
      </Section>}

      {activeTab === 'paystack' && canPaystack && <Section title="Paystack" description="Set the keys used by the backend to initialize and verify shop payments.">
        {paystack ? (
          <form onSubmit={savePaystack} className="grid gap-4 sm:grid-cols-2">
            <Field title="Public key"><Input value={paystack.public_key} onChange={(event) => setPaystack({ ...paystack, public_key: event.target.value })} placeholder="pk_live_…" autoComplete="off" /></Field>
            <Field title="Secret key"><PasswordInput value={paystack.secret_key} onChange={(event) => setPaystack({ ...paystack, secret_key: event.target.value })} placeholder={paystack.secret_key_set ? 'Leave blank to keep the current key' : 'sk_live_…'} autoComplete="new-password" /></Field>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
              <p className="m-0 text-sm text-muted-foreground">{paystack.secret_key_set ? 'Secret key is configured and stored securely. It is never displayed.' : 'No secret key is configured yet.'}</p>
              <Button type="submit" disabled={busy === 'paystack'}>{busy === 'paystack' ? 'Saving…' : 'Save Paystack keys'}</Button>
            </div>
          </form>
        ) : <Skeleton className="h-24" />}
      </Section>}

      {activeTab === 'push' && isSuper && <Section title="Push notifications" description="Standard Web Push, no Firebase. The keys are built into the app, so there is nothing to set up.">
        {push ? (
          <form onSubmit={savePush} className="grid gap-4">
            <Field title="Contact (sent to browser push services)"><Input value={push.subject} onChange={(event) => setPush({ ...push, subject: event.target.value })} placeholder="mailto:you@example.com" autoComplete="off" /></Field>
            <Field title="Public key (built in)"><Input readOnly value={push.public_key} className="font-mono" onFocus={(event) => event.target.select()} /></Field>
            <div><Button type="submit" disabled={busy === 'push'}>{busy === 'push' ? 'Saving…' : 'Save'}</Button></div>
          </form>
        ) : <Skeleton className="h-24" />}
      </Section>}

      {activeTab === 'sessions' && <Section title="Sessions" description="Devices currently signed in to admin with your account.">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm"><strong className="font-semibold">{profile.sessions}</strong> active session{profile.sessions === 1 ? '' : 's'} (including this one)</span>
          <Button type="button" onClick={signOutOthers} disabled={busy === 'sessions' || profile.sessions <= 1} variant="outline">{busy === 'sessions' ? 'Signing out…' : 'Sign out other sessions'}</Button>
        </div>
      </Section>}

      {activeTab === 'team' && isSuper && <Section title="Admin team" description="People who can sign in to this admin dashboard, and which pages each one can use.">
        <ul className="m-0 list-none divide-y p-0">
          {admins.map((admin) => (
            <li key={admin.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0">
              <Avatar className="size-9"><AvatarFallback className="bg-primary text-sm font-medium text-primary-foreground">{admin.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
              <span className="min-w-0 flex-1"><strong className="font-medium block truncate text-sm">{admin.name}{admin.id === profile.id && <span className="ml-2 text-[13px] font-normal text-muted-foreground">(you)</span>}</strong><span className="block truncate text-[13px] text-muted-foreground">{admin.email}, since {formatDate(admin.created_at)}</span><span className="mt-1 flex flex-wrap gap-1"><Badge tone={admin.permissions === null ? 'navy' : 'blue'}>{permissionSummary(admin.permissions)}</Badge></span></span>
              {admin.id !== profile.id && <span className="flex w-full justify-end gap-3 sm:w-auto"><Button type="button" onClick={() => setEditingAccess({ admin, permissions: admin.permissions })} variant="ghost" size="sm">Edit access</Button><Button type="button" onClick={() => removeAdmin(admin)} disabled={busy === `remove-${admin.id}`} variant="ghost" size="sm" className="text-destructive hover:text-destructive">Remove</Button></span>}
            </li>
          ))}
        </ul>
        <Button type="button" onClick={() => setAdding(true)} variant="outline" className="mt-3"><Plus />Add admin</Button>
      </Section>}

      {adding && (
        <Modal title="Add an admin" subtitle="They can sign in at /admin with this email and password." onClose={() => setAdding(false)} footer={<><Button type="button" onClick={() => setAdding(false)} variant="outline">Cancel</Button><Button type="submit" form="admin-form" disabled={busy === 'admin'}>{busy === 'admin' ? 'Adding…' : 'Add admin'}</Button></>}>
          <form id="admin-form" onSubmit={addAdmin} className="grid gap-4">
            <Field title="Full name"><Input required value={newAdmin.name} onChange={(event) => setNewAdmin({ ...newAdmin, name: event.target.value })} /></Field>
            <Field title="Email"><Input required type="email" value={newAdmin.email} onChange={(event) => setNewAdmin({ ...newAdmin, email: event.target.value })} /></Field>
            <Field title="Temporary password"><PasswordInput required minLength={10} autoComplete="new-password" value={newAdmin.password} onChange={(event) => setNewAdmin({ ...newAdmin, password: event.target.value })} /><span className="text-[13px] text-muted-foreground">{PASSWORD_HINT} Ask them to change it in Settings.</span></Field>
            <PermissionPicker value={newAdmin.permissions} onChange={(permissions) => setNewAdmin({ ...newAdmin, permissions })} />
          </form>
        </Modal>
      )}

      {editingAccess && (
        <Modal title={`${editingAccess.admin.name}'s access`} subtitle="They see only the pages for the areas you tick." onClose={() => setEditingAccess(null)} footer={<><Button type="button" onClick={() => setEditingAccess(null)} variant="outline">Cancel</Button><Button type="button" onClick={saveAccess} disabled={busy === 'access'}>{busy === 'access' ? 'Saving…' : 'Save access'}</Button></>}>
          <PermissionPicker value={editingAccess.permissions} onChange={(permissions) => setEditingAccess({ ...editingAccess, permissions })} />
        </Modal>
      )}
    </div>
  );
}
