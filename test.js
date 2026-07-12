const { Pool } = require('pg');
const pool = new Pool({
  user: 'postgres',
  host: '127.0.0.1', 
  database: 'postgres',
  password: 'selva',
  port: 5432,
});

(async () => {
  try {
    const res = await pool.query('SELECT NOW()');
    console.log('✅ Connected to PostgreSQL! Server time:', res.rows[0].now);

    // Try selecting from emp table
    const empRes = await pool.query('SELECT * FROM emp');
    if (empRes.rows.length === 0) {
      console.log('⚠️ No data found in emp table.');
    } else {
      console.log('📋 Employee data:', empRes.rows);
    }
  } catch (err) {
    console.error('❌ Query failed:', err.message);
  } finally {
    await pool.end();
  }
})();
