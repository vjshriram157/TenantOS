// Features the owner of a workspace can switch on and off.
const FEATURES = {
  teamInvites: 'Team invites',
  customBranding: 'Custom branding',
};

// Everything is on until the owner turns it off, including for workspaces
// saved before a feature was added.
function getFeatures(tenant) {
  return Object.fromEntries(
    Object.keys(FEATURES).map((name) => [name, tenant?.features?.[name] ?? true])
  );
}

module.exports = { FEATURES, getFeatures };
