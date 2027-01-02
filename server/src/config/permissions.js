// What each role may do. Sent to the client so that it can hide actions the
// user cannot take. The routes still do their own role checks, and
// test/rolePermissions.test.js fails if this list and the routes disagree.
const MEMBER = [
  'projects:view',
  'tasks:view', // Members see only tasks they created or were given.
  'tasks:create',
  'tasks:update-status',
  'users:view',
];

const ADMIN = [
  ...MEMBER,
  'projects:create',
  'projects:update',
  'projects:delete',
  'tasks:view-all',
  'tasks:update', // Every field, not just the status.
  'tasks:delete',
  'branding:update', // Company name and primary colour.
  'invites:view',
  'invites:create', // Members only, without invites:create-admin.
  'invites:cancel',
  'users:remove', // Members only, without users:remove-admin.
];

const OWNER = [
  ...ADMIN,
  'features:update',
  'invites:create-admin',
  'usage:view',
  'users:change-role',
  'users:remove-admin',
];

const ROLE_PERMISSIONS = { owner: OWNER, admin: ADMIN, member: MEMBER };

// An unknown role gets no permissions.
function getPermissions(role) {
  return Object.hasOwn(ROLE_PERMISSIONS, role) ? [...ROLE_PERMISSIONS[role]] : [];
}

module.exports = { ROLE_PERMISSIONS, getPermissions };
