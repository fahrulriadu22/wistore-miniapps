import pkg from 'pg';
const { Pool } = pkg;
import { randomUUID } from 'crypto'; // Tambahkan ini

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'wistore',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

export const getServices = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, 
        COALESCE(
          json_agg(
            json_build_object(
              'quantity', r.package_quantity,
              'price', r.price_per_unit
            ) ORDER BY r.package_quantity
          ) FILTER (WHERE r.id IS NOT NULL),
          '[]'
        ) as multiplier_options
      FROM products p
      LEFT JOIN social_boost_price_rules r ON r.product_uuid = p.id
      WHERE p.service_type IS NOT NULL
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error in getServices:', error.message);
    res.status(500).json({ error: error.message });
  }
};

export const saveService = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { service_name, description, base_price, multiplier_options, ...rest } = req.body;
    
    // Gunakan UUID yang benar, bukan string biasa
    const productId = randomUUID(); // <-- PERUBAHAN PENTING
    const serviceId = Math.floor(Math.random() * 900000) + 100000;
    
    console.log('Saving service:', { service_name, productId, serviceId });
    
    // Insert product - id sekarang UUID
    await client.query(`
      INSERT INTO products (
        id, name, description, price, 
        min_order, max_order, service_type,
        refill_days, speed, quality, country,
        is_best_seller, is_active, custom_pricing_enabled,
        category_id, stock, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW())
    `, [
      productId, // UUID
      service_name, 
      description, 
      base_price,
      rest.min_order || 100, 
      rest.max_order || 1000, 
      rest.service_type || 'followers',
      rest.refill_days || 0, 
      rest.speed || 'normal', 
      rest.quality || 'standard',
      rest.country || 'Indonesia', 
      rest.is_best_seller || false, 
      rest.is_active !== false, 
      rest.custom_pricing_enabled !== false,
      '66666666-6666-6666-6666-666666666666', 
      0
    ]);
    
    console.log('Product inserted, adding price rules...');
    
    // Insert price rules - product_uuid harus UUID
    if (multiplier_options && multiplier_options.length > 0) {
      for (const option of multiplier_options) {
        await client.query(`
          INSERT INTO social_boost_price_rules (
            service_id, service_name, package_label, package_quantity,
            price_per_unit, is_active, product_uuid, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
        `, [
          serviceId, 
          service_name, 
          `${option.quantity} ${rest.service_type || 'units'}`,
          option.quantity, 
          option.price, 
          rest.is_active !== false, 
          productId // UUID
        ]);
      }
    }
    
    await client.query('COMMIT');
    console.log('Transaction committed successfully');
    res.json({ success: true, productId });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in saveService:', error.message);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};

export const deleteService = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Hapus price rules dulu
    await client.query('DELETE FROM social_boost_price_rules WHERE product_uuid = $1', [id]);
    // Hapus product
    await client.query('DELETE FROM products WHERE id = $1', [id]);
    
    await client.query('COMMIT');
    res.json({ success: true });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in deleteService:', error.message);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};