const { Pool } = require('pg');

/**
 * PostgreSQL connection pool configuration
 * Uses environment variables for database credentials
 */
const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'postgres',
  port: process.env.POSTGRES_PORT || 5432,
  database: process.env.POSTGRES_DB || 'cte_dev',
  user: process.env.POSTGRES_USER || 'dev_user',
  password: process.env.POSTGRES_PASSWORD || 'dev_password_123',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test the database connection
pool.on('connect', () => {
  console.log('✓ Database connection established');
});

pool.on('error', (err) => {
  console.error('Unexpected database error:', err);
  process.exit(-1);
});

module.exports = pool;
