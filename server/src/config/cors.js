// Returns the origins the cors middleware should accept for a CLIENT_URL value,
// which may list several origins separated by commas. Tenants open the client on
// their own subdomain, so http://localhost:5173 also allows
// http://acme.localhost:5173. Scheme and port must still match.
function getAllowedOrigins(clientUrl) {
  return clientUrl.split(',').flatMap((entry) => {
    const origin = entry.trim().toLowerCase().replace(/\/$/, '');
    const [scheme, host] = origin.split('://');
    if (!host) return [];

    const escapedHost = host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return [origin, new RegExp(`^${scheme}://[a-z0-9-]+\\.${escapedHost}$`)];
  });
}

module.exports = { getAllowedOrigins };
