// company-a.localhost -> "company-a"; plain localhost or tenantos.com -> null
export function getTenantSlug(hostname = window.location.hostname) {
  const parts = hostname.split('.')
  const isLocal = parts.at(-1) === 'localhost'
  const hasSubdomain = isLocal ? parts.length > 1 : parts.length > 2
  return hasSubdomain && parts[0] !== 'www' ? parts[0] : null
}
