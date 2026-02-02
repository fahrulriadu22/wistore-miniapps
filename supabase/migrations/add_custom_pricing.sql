-- Tambah kolom untuk custom pricing di tabel products
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS is_best_seller BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS custom_pricing_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS package_options JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS base_price_per_unit INTEGER,
ADD COLUMN IF NOT EXISTS supplier_price_per_unit INTEGER;

-- Buat tabel untuk menyimpan custom price rules
CREATE TABLE IF NOT EXISTS social_boost_price_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id INTEGER NOT NULL,
    service_name TEXT NOT NULL,
    package_label TEXT NOT NULL,
    package_quantity INTEGER NOT NULL,
    price_per_unit INTEGER NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(service_id, package_label)
);

-- Enable RLS (jika menggunakan Supabase)
-- ALTER TABLE social_boost_price_rules ENABLE ROW LEVEL SECURITY;

-- Policy: Untuk lokal, kita disable RLS atau buat policy sederhana
-- CREATE POLICY "Enable all access for all users" ON social_boost_price_rules
--     FOR ALL USING (true);

-- Atau untuk development, cukup disable RLS:
ALTER TABLE social_boost_price_rules DISABLE ROW LEVEL SECURITY;

-- Buat index untuk performa
CREATE INDEX IF NOT EXISTS idx_social_boost_price_rules_service_id ON social_boost_price_rules(service_id);
CREATE INDEX IF NOT EXISTS idx_social_boost_price_rules_is_active ON social_boost_price_rules(is_active);

-- Insert sample price rules untuk best seller
INSERT INTO social_boost_price_rules (service_id, service_name, package_label, package_quantity, price_per_unit, is_active) VALUES
(123, 'Instagram Followers Aktif Indonesia', '200 Followers', 200, 180, true),
(123, 'Instagram Followers Aktif Indonesia', '500 Followers', 500, 165, true),
(123, 'Instagram Followers Aktif Indonesia', '1000 Followers', 1000, 150, true),
(456, 'Instagram Likes Real Indonesia', '200 Likes', 200, 90, true),
(456, 'Instagram Likes Real Indonesia', '500 Likes', 500, 85, true),
(456, 'Instagram Likes Real Indonesia', '1000 Likes', 1000, 80, true),
(789, 'TikTok Followers Aktif Indonesia', '200 Followers', 200, 200, true),
(789, 'TikTok Followers Aktif Indonesia', '500 Followers', 500, 190, true),
(789, 'TikTok Followers Aktif Indonesia', '1000 Followers', 1000, 180, true)
ON CONFLICT (service_id, package_label) DO NOTHING;