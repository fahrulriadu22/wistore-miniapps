-- ============================================
-- ADD PRODUCT VARIANTS FEATURE
-- ============================================
-- Jalankan SQL ini di Supabase SQL Editor
-- Untuk menambahkan fitur varian produk
-- ============================================

-- 1. Add parent_id column to products table
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES products(id) ON DELETE CASCADE;

-- 2. Add index for better performance
CREATE INDEX IF NOT EXISTS idx_products_parent_id ON products(parent_id);

-- 3. Create function to get product with variants count
CREATE OR REPLACE FUNCTION public.get_products_with_variants()
RETURNS TABLE (
    id UUID,
    name TEXT,
    price NUMERIC,
    image_url TEXT,
    category TEXT,
    description TEXT,
    parent_id UUID,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    stock_count BIGINT,
    variants_count BIGINT,
    is_parent BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.name,
        p.price,
        p.image_url,
        p.category,
        p.description,
        p.parent_id,
        p.created_at,
        p.updated_at,
        (SELECT COUNT(*) FROM product_stocks ps WHERE ps.product_id = p.id AND ps.is_sold = FALSE) AS stock_count,
        (SELECT COUNT(*) FROM products v WHERE v.parent_id = p.id) AS variants_count,
        (p.parent_id IS NULL AND EXISTS(SELECT 1 FROM products v WHERE v.parent_id = p.id)) AS is_parent
    FROM products p
    ORDER BY p.created_at DESC;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.get_products_with_variants() TO anon, authenticated;

-- ============================================
-- EXAMPLE DATA STRUCTURE
-- ============================================
-- 
-- Parent Product (Alight Motion - shown on homepage):
-- | id          | name          | parent_id | price  |
-- |-------------|---------------|-----------|--------|
-- | uuid-parent | Alight Motion | NULL      | 0      | <- parent, price irrelevant
--
-- Variant Products (shown in modal):
-- | id           | name                   | parent_id   | price  |
-- |--------------|------------------------|-------------|--------|
-- | uuid-v1      | Alight Motion 1 Bulan  | uuid-parent | 15000  |
-- | uuid-v2      | Alight Motion 1 Tahun  | uuid-parent | 50000  |
--
-- ============================================
