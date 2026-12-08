require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

/**
 * Initializes the sales_analytics database by running schema.sql and seed.sql.
 * Uses multipleStatements only inside this setup script.
 */
async function initDatabase() {
  const sslConfig =
    process.env.DB_SSL === 'true'
      ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
      : undefined;

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    ...(sslConfig ? { ssl: sslConfig } : { allowPublicKeyRetrieval: true })
  });

  try {
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');

    console.log('Running schema.sql...');
    await connection.query(schemaSql);

    console.log('Running seed.sql...');
    await connection.query(seedSql);

    const bcrypt = require('bcrypt');
    const rounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;
    const demoHash = await bcrypt.hash('Password@123', rounds);
    await connection.query('UPDATE sales_analytics.users SET password_hash = ?', [demoHash]);

    console.log('Database initialized and seeded successfully (31 tables).');
  } finally {
    await connection.end();
  }
}

initDatabase().catch((err) => {
  console.error('Database initialization failed:', err.message);
  process.exit(1);
});
