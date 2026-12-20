require('dotenv').config();

const express = require('express');
const cors = require('cors');
const tenantResolver = require('./middleware/tenantResolver');
const tenantsRouter = require('./routes/tenants');

const app = express();
const PORT = process.env.PORT || 5000;

// CLIENT_URL may list several origins, separated by commas.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''));

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.use('/api', tenantResolver);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TenantOS API' });
});
app.use('/api/tenants', tenantsRouter);

// Only listen when run directly, so tests can import the app.
if (require.main === module) {
  app.listen(PORT, (error) => {
    if (error) throw error;
    console.log(`TenantOS API listening on port ${PORT}`);
  });
}

module.exports = app;
