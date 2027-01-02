import { useEffect, useState } from 'react';
import { Check, Copy, UserPlus } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { DeleteButton, Dialog, ErrorNote, Field } from '../components/ui';

const ROLE_LABELS = { owner: 'Owner', admin: 'Admin', member: 'Member' };

const roleOptions = ['member', 'admin'].map((role) => (
  <option key={role} value={role}>
    {ROLE_LABELS[role]}
  </option>
));

// The token goes after the #, so that it never reaches a server log.
const inviteLink = (token) => `${window.location.origin}/invite#${token}`;

const formatDate = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

export default function Team() {
  const { user } = useAuth();
  const { companyName, hasFeature } = useTenant();
  const isOwner = user?.role === 'owner';
  const canManage = isOwner || user?.role === 'admin';
  const invitesOn = hasFeature('teamInvites');

  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ email: '', role: 'member' });
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  async function loadInvites() {
    const res = await api.get('/invites');
    setInvites(res.invites);
  }

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [team] = await Promise.all([api.get('/users'), canManage && loadInvites()]);
        setMembers(team.users);
      } catch (err) {
        setError(err.message || 'Could not load the team.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [canManage]);

  function openForm() {
    setForm({ email: '', role: 'member' });
    setFormError('');
    setCreated(null);
    setCopied(false);
    setFormOpen(true);
  }

  async function handleInvite(e) {
    e.preventDefault();
    setSending(true);
    setFormError('');
    try {
      const { invite, token } = await api.post('/invites', { email: form.email.trim(), role: form.role });
      setCreated({ ...invite, link: inviteLink(token) });
      // The link is shown only once, so a failed refresh must not hide it.
      await loadInvites().catch(() => {});
    } catch (err) {
      setFormError(err.message || 'Could not create the invite.');
    } finally {
      setSending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(created.link);
      setCopied(true);
    } catch {
      setFormError('Could not copy the link. Select it and copy it yourself.');
    }
  }

  async function handleRoleChange(id, role) {
    setError('');
    try {
      const res = await api.patch(`/users/${id}/role`, { role });
      setMembers((prev) => prev.map((member) => (member.id === id ? res.user : member)));
    } catch (err) {
      setError(err.message || 'Could not change the role.');
    }
  }

  async function handleRemove(id) {
    setError('');
    try {
      await api.delete(`/users/${id}`);
      setMembers((prev) => prev.filter((member) => member.id !== id));
    } catch (err) {
      setError(err.message || 'Could not remove this person.');
    }
  }

  async function handleCancelInvite(id) {
    setError('');
    try {
      await api.delete(`/invites/${id}`);
      setInvites((prev) => prev.filter((invite) => invite.id !== id));
    } catch (err) {
      setError(err.message || 'Could not cancel the invite.');
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="heading text-4xl sm:text-5xl">Team</h1>
        {canManage && invitesOn && (
          <button type="button" onClick={openForm} className="btn btn-main">
            <UserPlus className="h-4 w-4" />
            Invite someone
          </button>
        )}
      </div>

      {canManage && !invitesOn && (
        <p className="mt-4 text-muted">
          Team invites are off, so links already sent will not work.{' '}
          {isOwner ? 'You can turn them on under Features.' : 'The owner can turn them back on.'}
        </p>
      )}

      {error && (
        <div className="mt-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {loading && <p className="mt-8 text-muted">Loading the team...</p>}

      {!loading && members.length > 0 && (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {members.map((member) => {
            const isSelf = member.id === user.id;
            const canChangeRole = isOwner && member.role !== 'owner';
            const canRemove = !isSelf && (canChangeRole || (canManage && member.role === 'member'));

            return (
              <li key={member.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">
                    {member.fullName}
                    {isSelf && <span className="font-normal text-muted"> (you)</span>}
                  </h2>
                  <p className="text-muted [overflow-wrap:anywhere]">{member.email}</p>
                </div>
                <div className="flex min-h-[2.875rem] shrink-0 items-center gap-2">
                  {canChangeRole ? (
                    <select
                      value={member.role}
                      aria-label={`Change role for ${member.fullName}`}
                      onChange={(e) => handleRoleChange(member.id, e.target.value)}
                      className="field w-36"
                    >
                      {roleOptions}
                    </select>
                  ) : (
                    <p className="font-semibold">{ROLE_LABELS[member.role]}</p>
                  )}
                  {canRemove && (
                    <DeleteButton verb="Remove" name={member.fullName} onDelete={() => handleRemove(member.id)} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && canManage && invites.length > 0 && (
        <section className="mt-12">
          <h2 className="heading text-2xl">Waiting to join</h2>
          <ul className="mt-3 divide-y divide-line">
            {invites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="min-w-0">
                  <p className="font-semibold [overflow-wrap:anywhere]">{invite.email}</p>
                  <p className="text-sm text-muted">
                    Invited as {ROLE_LABELS[invite.role].toLowerCase()}, expires {formatDate(invite.expiresAt)}
                  </p>
                </div>
                <DeleteButton
                  verb="Cancel invite"
                  name={invite.email}
                  onDelete={() => handleCancelInvite(invite.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {canManage && (
        <Dialog open={formOpen} title={created ? 'Invite ready' : 'Invite someone'} onClose={() => setFormOpen(false)}>
          {created ? (
            <div className="flex flex-col gap-5">
              <p>
                Send this link to <strong className="[overflow-wrap:anywhere]">{created.email}</strong>. It works once,
                until {formatDate(created.expiresAt)}. You can&apos;t see it again after closing this window.
              </p>
              <input
                type="text"
                readOnly
                value={created.link}
                aria-label="Invite link"
                onFocus={(e) => e.target.select()}
                className="field"
              />
              <ErrorNote>{formError}</ErrorNote>
              <button type="button" onClick={copyLink} className="btn btn-main">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleInvite} className="flex flex-col gap-5">
              <Field label="Work email">
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  required
                  className="field"
                />
              </Field>
              {isOwner ? (
                <Field label="Role">
                  <select
                    value={form.role}
                    onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}
                    className="field"
                  >
                    {roleOptions}
                  </select>
                </Field>
              ) : (
                <p className="text-muted">They will join {companyName} as a member. Only the owner can invite admins.</p>
              )}
              <ErrorNote>{formError}</ErrorNote>
              <button type="submit" disabled={sending} className="btn btn-main">
                {sending ? 'Creating...' : 'Create invite link'}
              </button>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
