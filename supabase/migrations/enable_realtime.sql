-- ============================================
-- ENABLE REALTIME FOR ORDERS TABLE
-- ============================================
-- Jalankan SQL ini di Supabase SQL Editor
-- Untuk mengaktifkan notifikasi real-time pembelian
-- ============================================

-- 1. Enable Realtime on orders table
ALTER PUBLICATION supabase_realtime ADD TABLE orders;

-- 2. Enable Replica Identity for UPDATE events (required for old record data)
ALTER TABLE orders REPLICA IDENTITY FULL;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Check if realtime is enabled for orders
SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';

-- Check replica identity
SELECT relname, relreplident 
FROM pg_class 
WHERE relname = 'orders';
-- 'f' = FULL (correct), 'd' = DEFAULT, 'n' = NOTHING

-- ============================================
-- OPTIONAL: Enable for other tables
-- ============================================

-- Enable realtime for product_stocks (to track stock changes)
-- ALTER PUBLICATION supabase_realtime ADD TABLE product_stocks;
-- ALTER TABLE product_stocks REPLICA IDENTITY FULL;

-- Enable realtime for order_items
-- ALTER PUBLICATION supabase_realtime ADD TABLE order_items;
-- ALTER TABLE order_items REPLICA IDENTITY FULL;

-- ============================================
-- TROUBLESHOOTING
-- ============================================

-- If you get "table already in publication" error, ignore it
-- The table is already enabled for realtime

-- To remove a table from realtime:
-- ALTER PUBLICATION supabase_realtime DROP TABLE orders;

-- To check all tables in realtime publication:
-- SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
