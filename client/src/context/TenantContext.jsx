import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import api, { getTenantSubdomain } from '../utils/api';
import { DEFAULT_COLOR, applyBrandColor } from '../lib/theme';

const TenantContext = createContext(null);
const CACHE_KEY = 'tenantos_tenant';

// Remembering the last tenant avoids a flash of the default colour on reload.
function readCachedTenant(slug) {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    return cached?.subdomain === slug ? cached : null;
  } catch {
    return null;
  }
}

export function TenantProvider({ children }) {
  const slug = getTenantSubdomain();
  const [tenant, setTenant] = useState(() => readCachedTenant(slug));

  useEffect(() => {
    let active = true;

    api
      .get('/tenants/me')
      .then((res) => active && setTenant(res.tenant))
      .catch((err) => {
        // Keep the remembered branding if the server is only unreachable.
        if (active && err.status === 404) setTenant(null);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const companyName = tenant?.companyName || slug;
  const primaryColor = tenant?.branding?.primaryColor || DEFAULT_COLOR;

  useLayoutEffect(() => {
    applyBrandColor(primaryColor);
    document.title = `${companyName} | TenantOS`;
  }, [companyName, primaryColor]);

  useEffect(() => {
    if (tenant) localStorage.setItem(CACHE_KEY, JSON.stringify(tenant));
    else localStorage.removeItem(CACHE_KEY);
  }, [tenant]);

  // Everything counts as on until the server says otherwise. The server also checks.
  const features = tenant?.features;

  const value = useMemo(
    () => ({
      slug,
      companyName,
      primaryColor,
      setTenant,
      hasFeature: (name) => features?.[name] !== false,
    }),
    [slug, companyName, primaryColor, features]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used inside TenantProvider');
  }
  return ctx;
}
