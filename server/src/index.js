require('dotenv').config();

const express = require('express');
const cors = require('cors');
const tenantResolver = require('./middleware/tenantResolver');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api', tenantResolver);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TenantOS API' });
});

// Only listen when run directly, so tests can import the app.
if (require.main === module) {
  app.listen(PORT, (error) => {
    if (error) throw error;
    console.log(`TenantOS API listening on port ${PORT}`);
  });
}

module.exports = app;
