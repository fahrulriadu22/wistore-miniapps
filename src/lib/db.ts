import { Pool } from 'pg';

// PostgreSQL local tanpa password
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'wistore',
  user: 'postgres',
  // password: '', // Kosong jika no password
  max: 10,
});

export const query = async (text: string, params?: any[]) => {
  const client = await pool.connect();
  try {
    console.log('Executing query:', text);
    const result = await client.query(text, params);
    return result;
  } catch (error: any) {
    console.error('Query error:', error.message);
    throw error;
  } finally {
    client.release();
  }
};

export const transaction = async (callback: (client: any) => Promise<any>) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};