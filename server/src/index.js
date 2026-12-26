require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { getAllowedOrigins } = require('./config/cors');
const connectDatabase = require('./config/db');
const tenantResolver = require('./middleware/tenantResolver');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const tenantsRouter = require('./routes/tenants');
const authRouter = require('./routes/auth');
const invitesRouter = require('./routes/invites');
const usersRouter = require('./routes/users');
const projectsRouter = require('./modules/projects/project.routes');
const tasksRouter = require('./modules/tasks/task.routes');

const app = express();
const PORT = process.env.PORT || 5000;

// Behind a proxy, req.ip is the proxy's address unless its X-Forwarded-For is
// trusted, and the rate limits are per IP. Off by default: anyone can send it.
const trustProxy = process.env.TRUST_PROXY?.trim();
if (trustProxy && trustProxy !== 'false') {
  // Express reads a number as a hop count, but the string "1" as an address.
  app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
}

app.use(cors({ origin: getAllowedOrigins(process.env.CLIENT_URL || 'http://localhost:5173') }));
app.use(express.json());

app.use('/api', tenantResolver);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TenantOS API' });
});

app.use('/api/tenants', tenantsRouter);
app.use('/api/auth', authRouter);
app.use('/api/invites', invitesRouter);
app.use('/api/users', usersRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/tasks', tasksRouter);

// Keep these last so they cover every route above.
app.use(notFound);
app.use(errorHandler);

// Only listen when run directly, so tests can import the app.
if (require.main === module) {
  connectDatabase()
    .then(() => {
      app.listen(PORT, (error) => {
        if (error) throw error;
        console.log(`TenantOS API listening on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error(`Could not start: ${error.message}`);
      process.exit(1);
    });
}

module.exports = app;