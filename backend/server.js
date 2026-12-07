require('dotenv').config();
const app = require('./app');
const { pool, testConnection } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

let server;

async function startServer() {
  try {
    await testConnection();
    console.log('MySQL connection pool verified.');
  } catch (err) {
    console.warn(`Warning: MySQL connection failed on startup (${err.message}). Check .env and MySQL server.`);
  }

  server = app.listen(PORT, () => {
    console.log(`Sales & Employee Analytics server running on http://localhost:${PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing server and MySQL pool...`);
  if (server) {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  } else {
    await pool.end();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
