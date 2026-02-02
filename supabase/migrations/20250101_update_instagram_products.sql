-- ============================================
-- INTEGRASI PRODUK INSTAGRAM KE SYSTEM YANG ADA
-- ============================================

-- 1. BUAT KATEGORI SOCIAL BOOST (jika belum ada)
INSERT INTO categories (id, name, slug) 
VALUES 
('66666666-6666-6666-6666-666666666666', 'Social Boost', 'social-boost')
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- 2. INSERT 4 PRODUK INSTAGRAM
-- a. Followers Indonesia
INSERT INTO products (
    id, name, description, price, 
    is_active, min_order, max_order, 
    category_id, is_best_seller,
    custom_pricing_enabled, service_type,
    refill_days, speed, quality, country,
    created_at
) VALUES (
    '11111111-1111-1111-1111-111111111111',
    'FOLLOWERS INSTAGRAM INDONESIA REAL', 
    'Instagram Followers Indonesia MDN 2 [ REFILL 7 HARI ] [ Max 2K ] [ BOT - HQ ]', 
    40091, 
    true, 100, 2000, 
    '66666666-6666-6666-6666-666666666666', true,
    true, 'instagram-followers-id',
    7, 'normal', 'bot-hq', 'Indonesia',
    NOW()
) ON CONFLICT (id) DO UPDATE 
SET 
    name = EXCLUDED.name,
    is_active = EXCLUDED.is_active,
    service_type = EXCLUDED.service_type;

-- b. Followers International  
INSERT INTO products (
    id, name, description, price, 
    is_active, min_order, max_order, 
    category_id, is_best_seller,
    custom_pricing_enabled, service_type,
    refill_days, speed, quality, country,
    created_at
) VALUES (
    '22222222-2222-2222-2222-222222222222',
    'FOLLOWERS INSTAGRAM LUAR NEGERI', 
    'Instagram Followers [ MP4 ] [ Less Drop - No Refill ] [ Speed 100K/days ] [ Mix Accounts with Posts ] [ Cheapest ]', 
    10355, 
    true, 100, 10000, 
    '66666666-6666-6666-6666-666666666666', false,
    true, 'instagram-followers-intl',
    0, 'fast', 'mix-accounts', 'International',
    NOW()
) ON CONFLICT (id) DO UPDATE 
SET 
    name = EXCLUDED.name,
    is_active = EXCLUDED.is_active,
    service_type = EXCLUDED.service_type;

-- c. Likes Indonesia
INSERT INTO products (
    id, name, description, price, 
    is_active, min_order, max_order, 
    category_id, is_best_seller,
    custom_pricing_enabled, service_type,
    refill_days, speed, quality, country,
    created_at
) VALUES (
    '33333333-3333-3333-3333-333333333333',
    'LIKE INSTAGRAM INDONESIA REAL', 
    'Instagram Likes Indonesia Server 4 [ max 500 ] [ No Refill ]', 
    14625, 
    true, 10, 500, 
    '66666666-6666-6666-6666-666666666666', true,
    true, 'instagram-likes-id',
    0, 'instant', 'real', 'Indonesia',
    NOW()
) ON CONFLICT (id) DO UPDATE 
SET 
    name = EXCLUDED.name,
    is_active = EXCLUDED.is_active,
    service_type = EXCLUDED.service_type;

-- d. Views Indonesia
INSERT INTO products (
    id, name, description, price, 
    is_active, min_order, max_order, 
    category_id, is_best_seller,
    custom_pricing_enabled, service_type,
    refill_days, speed, quality, country,
    created_at
) VALUES (
    '44444444-4444-4444-4444-444444444444',
    'VIEWS INSTAGRAM INDONESIA', 
    'instagram view Server 14 [ INSTANT ] [ Works for Reels ]', 
    37, 
    true, 1000, 100000, 
    '66666666-6666-6666-6666-666666666666', false,
    true, 'instagram-views-id',
    0, 'instant', 'standard', 'Indonesia',
    NOW()
) ON CONFLICT (id) DO UPDATE 
SET 
    name = EXCLUDED.name,
    is_active = EXCLUDED.is_active,
    service_type = EXCLUDED.service_type;

-- 3. UPDATE SOCIAL_BOOST_PRICE_RULES UNTUK INSTAGRAM
-- Hapus data lama (optional, bisa skip kalo mau keep)
DELETE FROM social_boost_price_rules 
WHERE service_id IN (123, 124, 125, 126, 456, 789);

-- Insert price rules untuk Instagram
INSERT INTO social_boost_price_rules (service_id, service_name, package_label, package_quantity, price_per_unit, is_active) VALUES
-- FOLLOWERS INDONESIA (service_id: 1)
(1, 'FOLLOWERS INSTAGRAM INDONESIA REAL', '200 Followers', 200, 40091, true),
(1, 'FOLLOWERS INSTAGRAM INDONESIA REAL', '500 Followers', 500, 38000, true),
(1, 'FOLLOWERS INSTAGRAM INDONESIA REAL', '1000 Followers', 1000, 35000, true),
(1, 'FOLLOWERS INSTAGRAM INDONESIA REAL', '2000 Followers', 2000, 32000, true),

-- FOLLOWERS INTERNATIONAL (service_id: 2)  
(2, 'FOLLOWERS INSTAGRAM LUAR NEGERI', '1000 Followers', 1000, 10355, true),
(2, 'FOLLOWERS INSTAGRAM LUAR NEGERI', '5000 Followers', 5000, 9800, true),
(2, 'FOLLOWERS INSTAGRAM LUAR NEGERI', '10000 Followers', 10000, 9200, true),

-- LIKES INDONESIA (service_id: 3)
(3, 'LIKE INSTAGRAM INDONESIA REAL', '100 Likes', 100, 14625, true),
(3, 'LIKE INSTAGRAM INDONESIA REAL', '200 Likes', 200, 14000, true),
(3, 'LIKE INSTAGRAM INDONESIA REAL', '500 Likes', 500, 13500, true),

-- VIEWS INDONESIA (service_id: 4)
(4, 'VIEWS INSTAGRAM INDONESIA', '5000 Views', 5000, 37, true),
(4, 'VIEWS INSTAGRAM INDONESIA', '10000 Views', 10000, 35, true),
(4, 'VIEWS INSTAGRAM INDONESIA', '50000 Views', 50000, 32, true),
(4, 'VIEWS INSTAGRAM INDONESIA', '100000 Views', 100000, 30, true)

ON CONFLICT (service_id, package_label) DO UPDATE 
SET 
    price_per_unit = EXCLUDED.price_per_unit,
    is_active = EXCLUDED.is_active;

-- 4. UPDATE SAMPLE SERVICES DI FRONTEND (SocialBoost.tsx)
-- Data sample di frontend perlu diupdate dengan produk Instagram
-- Lihat update code di bawah