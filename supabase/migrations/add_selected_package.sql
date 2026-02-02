-- Tambah kolom selected_package ke social_boost_orders
ALTER TABLE social_boost_orders 
ADD COLUMN IF NOT EXISTS selected_package TEXT;

-- Update beberapa data sample jika ada
UPDATE social_boost_orders 
SET selected_package = 
    CASE 
        WHEN quantity = 200 THEN '200 Followers'
        WHEN quantity = 500 THEN '500 Followers' 
        WHEN quantity = 1000 THEN '1000 Followers'
        WHEN quantity = 200 AND category LIKE '%Like%' THEN '200 Likes'
        WHEN quantity = 500 AND category LIKE '%Like%' THEN '500 Likes'
        WHEN quantity = 1000 AND category LIKE '%Like%' THEN '1000 Likes'
        ELSE 'Custom'
    END
WHERE selected_package IS NULL;

-- Buat index untuk selected_package
CREATE INDEX IF NOT EXISTS idx_social_boost_orders_selected_package ON social_boost_orders(selected_package);