require('dotenv').config();
const app = require('./app');
const { pool } = require('./config/db');

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('MySQL connection pool verified.');
  } catch (err) {
    console.warn('Warning: Unable to verify MySQL connection at startup:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`VoltCraft API server running at http://localhost:${PORT}`);
  });
}

start();
