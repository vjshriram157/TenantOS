// Runs the whole app with sample companies held in memory: npm run demo
// It needs no database and no .env file, and everything resets when it stops.
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { existsSync } = require('node:fs');
const path = require('node:path');

const API_PORT = 5000;
const WEB_PORT = 5173;
const API_URL = `http://localhost:${API_PORT}/api`;
// Only ever used for the sample companies below.
const DEMO_PASSWORD = 'demo-pass-2026';

// Set before the app loads, so a real .env can never be used here.
Object.assign(process.env, {
  JWT_SECRET: randomBytes(32).toString('hex'),
  CLIENT_URL: `http://localhost:${WEB_PORT}`,
  MONGO_URI: '',
});

const app = require('./src/index');
const { useMemoryDb } = require('./test-support/memoryDb');

const CLIENT_DIR = path.join(__dirname, '../client');
const VITE = path.join(CLIENT_DIR, 'node_modules/vite/bin/vite.js');

const COMPANIES = [
  {
    name: 'FreshMart',
    subdomain: 'freshmart',
    color: '#10B981',
    project: 'Festival stock order',
    members: [
      ['Asha Menon', 'asha', 'admin'],
      ['Ravi Kumar', 'ravi', 'member'],
    ],
    tasks: [
      { title: 'Confirm supplier prices', status: 'completed', priority: 'high' },
      { title: 'Order fresh produce', status: 'in-progress', priority: 'high' },
      { title: 'Plan delivery slots', status: 'todo', priority: 'medium', assignee: 'Ravi Kumar' },
    ],
  },
  {
    name: 'SpeedAuto',
    subdomain: 'speedauto',
    color: '#06B6D4',
    project: 'New showroom',
    members: [],
    tasks: [
      { title: 'Sign the lease', status: 'completed', priority: 'high' },
      { title: 'Install display lights', status: 'in-progress', priority: 'medium' },
    ],
  },
];

function request(method, url, { tenant, token, body } = {}) {
  return fetch(API_URL + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(tenant && { 'X-Tenant-ID': tenant }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
}

async function call(method, url, options) {
  const response = await request(method, url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(`${method} ${url}: ${response.status} ${data.message}`);
  return data;
}

// Goes through the real API, so the sample data follows the app's own rules.
async function addCompany({ name, subdomain, color, project, members, tasks }) {
  const { token } = await call('POST', '/auth/register', {
    body: {
      companyName: name,
      subdomain,
      fullName: `${name} Owner`,
      email: `owner@${subdomain}.example`,
      password: DEMO_PASSWORD,
    },
  });
  const as = { tenant: subdomain, token };
  await call('PATCH', '/tenants/me', { ...as, body: { branding: { primaryColor: color } } });

  for (const [fullName, mailbox, role] of members) {
    const email = `${mailbox}@${subdomain}.example`;
    const invite = await call('POST', '/invites', { ...as, body: { email, role } });
    await call('POST', '/invites/accept', {
      tenant: subdomain,
      body: { token: invite.token, fullName, password: DEMO_PASSWORD },
    });
  }

  const { users } = await call('GET', '/users', as);
  const { project: created } = await call('POST', '/projects', { ...as, body: { name: project } });
  for (const { assignee, ...task } of tasks) {
    const assignedTo = users.find((user) => user.fullName === assignee)?.id;
    await call('POST', '/tasks', {
      ...as,
      body: { ...task, projectId: created._id, ...(assignedTo && { assignedTo }) },
    });
  }
  return token;
}

// Asks the running server, so the answers printed are real.
async function showSecurityCheck(token) {
  console.log("\nSecurity check, using FreshMart's login:");
  for (const tenant of ['freshmart', 'speedauto']) {
    const { status } = await request('GET', '/projects', { tenant, token });
    console.log(`  ${tenant} projects: ${status} ${status === 200 ? 'allowed' : 'refused'}`);
  }
}

function startWebsite() {
  const args = [VITE, '--port', String(WEB_PORT), '--strictPort', '--logLevel', 'error'];
  const website = spawn(process.execPath, args, {
    cwd: CLIENT_DIR,
    env: { ...process.env, VITE_API_URL: API_URL },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  website.on('exit', () => {
    console.error(`The website stopped. If port ${WEB_PORT} is in use, close that program first.`);
    process.exit(1);
  });
  process.on('exit', () => website.kill());
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
}

async function waitForWebsite() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const response = await fetch(`http://localhost:${WEB_PORT}/`).catch(() => null);
    if (response?.ok) return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error('The website did not start.');
}

async function start(error) {
  if (error) {
    const inUse = error.code === 'EADDRINUSE';
    throw inUse ? new Error(`Port ${API_PORT} is in use. Close that program first.`) : error;
  }
  startWebsite();
  const [freshmart] = [await addCompany(COMPANIES[0]), await addCompany(COMPANIES[1])];
  await waitForWebsite();

  console.log('\nTenantOS demo is ready. Open these in Chrome or Edge:');
  for (const { subdomain } of COMPANIES) {
    console.log(`  http://${subdomain}.localhost:${WEB_PORT}    owner@${subdomain}.example`);
  }
  console.log('  FreshMart member: ravi@freshmart.example');
  console.log(`  Password for all of them: ${DEMO_PASSWORD}`);
  await showSecurityCheck(freshmart);
  console.log('\nKeep this window open. Press Ctrl+C to stop.');
}

function fail(error) {
  console.error(`Could not start the demo: ${error.message}`);
  process.exit(1);
}

if (!existsSync(VITE)) {
  fail(new Error('run "npm install" in the client folder first.'));
}
useMemoryDb();
app.listen(API_PORT, (error) => start(error).catch(fail));
