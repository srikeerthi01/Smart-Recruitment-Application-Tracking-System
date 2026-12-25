
import 'dotenv/config';
import { query, pool } from '../src/db.js';

async function testDatabase() {
  try {
    const result = await query('SELECT NOW()');

    console.log('Supabase connected successfully!');
    console.log('Database time:', result.rows[0].now);
  } catch (error) {
    console.error('Database connection failed:', error.message);
  } finally {
    await pool.end();
  }
}

testDatabase();
