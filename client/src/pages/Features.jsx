import { useState } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import { ErrorNote } from '../components/ui';

const FEATURES = [
  {
    name: 'teamInvites',
    label: 'Team invites',
    text: 'Owners and admins can invite people with a link. While this is off, links already sent do not work.',
  },
  {
    name: 'customBranding',
    label: 'Custom branding',
    text: 'Owners and admins can change the company colour. While this is off, everyone keeps the current colour.',
  },
];

function Switch({ on, ...props }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg font-semibold disabled:opacity-60"
      {...props}
    >
      <span className="w-7 text-right">{on ? 'On' : 'Off'}</span>
      <span
        className={`flex h-7 w-12 items-center rounded-full border-[1.5px] border-brand-text px-1 ${
          on ? 'justify-end bg-brand-text' : 'bg-panel'
        }`}
      >
        <span className={`h-4 w-4 rounded-full ${on ? 'bg-panel' : 'bg-brand-text'}`} />
      </span>
    </button>
  );
}

export default function Features() {
  const { user } = useAuth();
  const { companyName, hasFeature, setTenant } = useTenant();
  const isOwner = user?.role === 'owner';

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSwitch(name) {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.patch('/tenants/me/features', { [name]: !hasFeature(name) });
      setTenant(res.tenant);
    } catch (err) {
      setError(err.message || 'Could not save the change. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1 className="heading text-4xl sm:text-5xl">Features</h1>
      <p className="mt-4 max-w-prose">
        {isOwner
          ? `Choose what ${companyName} uses. A change is saved straight away, for everyone here.`
          : 'Only the owner can turn features on or off.'}
      </p>

      {error && (
        <div className="mt-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      <ul className="mt-8 max-w-3xl divide-y divide-line border-y border-line">
        {FEATURES.map(({ name, label, text }) => (
          <li key={name} className="flex items-center justify-between gap-6 py-5">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">{label}</h2>
              <p className="max-w-prose text-muted">{text}</p>
            </div>
            <Switch
              on={hasFeature(name)}
              aria-label={label}
              disabled={!isOwner}
              onClick={() => handleSwitch(name)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
