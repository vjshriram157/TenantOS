import { useLayoutEffect, useState } from 'react';
import { Check } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import Facade from '../components/Facade';
import { applyBrandColor, isHexColor, textColorOn } from '../lib/theme';

const ACCENTS = [
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Cyan', hex: '#06B6D4' },
];

export default function Branding() {
  const { user } = useAuth();
  const { slug, companyName, primaryColor: savedColor, setTenant, hasFeature } = useTenant();
  const brandingOn = hasFeature('customBranding');
  const canEdit = brandingOn && (user?.role === 'owner' || user?.role === 'admin');

  const [primaryColor, setPrimaryColor] = useState(savedColor);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const validColor = isHexColor(primaryColor);

  // Start from the saved colour, and drop an unsaved preview when leaving the page.
  // A layout effect, so that this clean-up runs before TenantContext applies a new colour.
  useLayoutEffect(() => {
    setPrimaryColor(savedColor);
    return () => applyBrandColor(savedColor);
  }, [savedColor]);

  function applyColor(value) {
    setPrimaryColor(value);
    setStatus('');
    if (isHexColor(value)) applyBrandColor(value);
  }

  async function handleSave() {
    setSaving(true);
    setStatus('');
    try {
      const res = await api.patch('/tenants/me', {
        branding: { primaryColor },
      });
      setTenant(res.tenant);
      setStatus(`Theme saved. Everyone at ${companyName} will see it.`);
    } catch (err) {
      setStatus(err.message || 'Could not save the theme. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1 className="heading text-4xl sm:text-5xl">Branding</h1>

      <div className="mt-8 grid gap-10 xl:grid-cols-[22rem_1fr]">
        <section aria-label="Company colour">
          <p className="max-w-prose">
            {!brandingOn && 'Custom branding is off, so the company colour cannot be changed.'}
            {brandingOn &&
              (canEdit
                ? 'Pick your company colour. The whole workspace shows it straight away, and saving keeps it for everyone.'
                : 'Only an owner or admin can change the company colour.')}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            {ACCENTS.map((item) => {
              const active = item.hex.toLowerCase() === primaryColor.toLowerCase();
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={active}
                  disabled={!canEdit}
                  onClick={() => applyColor(item.hex)}
                  className="flex h-20 items-end justify-between rounded-lg px-3 py-2 font-semibold"
                  style={{ backgroundColor: item.hex, color: textColorOn(item.hex) }}
                >
                  {item.name}
                  {active && <Check aria-hidden="true" className="h-5 w-5" strokeWidth={3} />}
                </button>
              );
            })}
          </div>

          <label className="mt-6 flex flex-col gap-1.5 font-semibold">
            Your own colour
            <span className="flex gap-3">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(primaryColor) ? primaryColor : savedColor}
                onChange={(e) => applyColor(e.target.value.toUpperCase())}
                disabled={!canEdit}
                aria-label="Colour picker"
                className="h-[2.875rem] w-14 shrink-0 cursor-pointer rounded-lg border-[1.5px] border-line bg-panel p-1"
              />
              <input
                type="text"
                value={primaryColor}
                onChange={(e) => applyColor(e.target.value.trim())}
                disabled={!canEdit}
                aria-label="Colour code"
                aria-invalid={!validColor}
                spellCheck="false"
                className="field font-medium"
              />
            </span>
          </label>
          {!validColor && <p className="mt-2 text-danger">Enter a colour code like #10B981.</p>}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !canEdit || !validColor}
            className="btn btn-main mt-6 w-full"
          >
            {saving ? 'Saving...' : 'Save theme'}
          </button>
          <p role="status" className="mt-3 min-h-6 font-medium">
            {status}
          </p>
        </section>

        <section>
          <h2 className="heading text-2xl">Your sign-in page</h2>
          <Facade
            name={companyName}
            address={`${slug}.tenantos.io`}
            seed={slug}
            className="mt-4 h-[28rem] rounded-2xl"
          />
        </section>
      </div>
    </>
  );
}
