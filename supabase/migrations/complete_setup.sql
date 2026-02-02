-- ==========================================
-- NINESHOP DATABASE SETUP - COMPLETE & CLEAN V3
-- ==========================================
-- Jalankan SELURUH file ini di Supabase SQL Editor
-- Admin login pakai credentials dari .env, tidak perlu Supabase Auth
-- ==========================================

-- ==========================================
-- STEP 1: CLEANUP & EXTENSIONS
-- ==========================================
DROP TABLE IF EXISTS public.social_boost_orders CASCADE;
DROP TABLE IF EXISTS public.order_items CASCADE;
DROP TABLE IF EXISTS public.orders CASCADE;
DROP TABLE IF EXISTS public.product_stocks CASCADE;
DROP TABLE IF EXISTS public.products CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.payment_settings CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- STEP 2: USERS TABLE (Custom Auth, bukan Supabase Auth)
-- ==========================================
CREATE TABLE public.users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    password_hash TEXT,
    is_admin BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users viewable by everyone" ON public.users FOR SELECT USING (true);
CREATE POLICY "Users can insert" ON public.users FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can update own" ON public.users FOR UPDATE USING (true);

-- ==========================================
-- STEP 3: CATEGORIES TABLE
-- ==========================================
CREATE TABLE public.categories (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories viewable by everyone" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Categories insert" ON public.categories FOR INSERT WITH CHECK (true);
CREATE POLICY "Categories update" ON public.categories FOR UPDATE USING (true);
CREATE POLICY "Categories delete" ON public.categories FOR DELETE USING (true);

-- ==========================================
-- STEP 4: PRODUCTS TABLE
-- ==========================================
CREATE TABLE public.products (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    price NUMERIC NOT NULL,
    stock INTEGER DEFAULT 0 NOT NULL,
    image_url TEXT,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT true,
    keterangan TEXT,
    login_instructions TEXT,
    min_order INTEGER DEFAULT 1,
    max_order INTEGER DEFAULT 1000,
    parent_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_parent_id ON products(parent_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Products viewable by everyone" ON public.products FOR SELECT USING (true);
CREATE POLICY "Products insert" ON public.products FOR INSERT WITH CHECK (true);
CREATE POLICY "Products update" ON public.products FOR UPDATE USING (true);
CREATE POLICY "Products delete" ON public.products FOR DELETE USING (true);

-- ==========================================
-- STEP 4.5: PRODUCT STOCKS TABLE
-- ==========================================
CREATE TABLE public.product_stocks (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_sold BOOLEAN DEFAULT false,
    sold_at TIMESTAMP WITH TIME ZONE,
    order_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_product_stocks_product ON product_stocks(product_id);
CREATE INDEX IF NOT EXISTS idx_product_stocks_sold ON product_stocks(is_sold);

ALTER TABLE public.product_stocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Product stocks viewable" ON public.product_stocks FOR SELECT USING (true);
CREATE POLICY "Product stocks insert" ON public.product_stocks FOR INSERT WITH CHECK (true);
CREATE POLICY "Product stocks update" ON public.product_stocks FOR UPDATE USING (true);
CREATE POLICY "Product stocks delete" ON public.product_stocks FOR DELETE USING (true);

-- ==========================================
-- STEP 5: ORDERS TABLE
-- ==========================================
CREATE TABLE public.orders (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    guest_id TEXT,
    guest_email TEXT,
    guest_phone TEXT,
    guest_name TEXT,
    is_guest BOOLEAN DEFAULT false,
    total_amount NUMERIC NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'processing', 'completed', 'cancelled', 'expired', 'failed')),
    payment_method TEXT,
    payment_url TEXT,
    trx_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Orders viewable by everyone" ON public.orders FOR SELECT USING (true);
CREATE POLICY "Orders insert" ON public.orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Orders update" ON public.orders FOR UPDATE USING (true);

-- Enable realtime
ALTER TABLE orders REPLICA IDENTITY FULL;

-- ==========================================
-- STEP 6: ORDER ITEMS TABLE
-- ==========================================
CREATE TABLE public.order_items (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    product_stock_id UUID,
    quantity INTEGER NOT NULL,
    price_at_time NUMERIC NOT NULL,
    price NUMERIC
);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Order items viewable by everyone" ON public.order_items FOR SELECT USING (true);
CREATE POLICY "Order items insert" ON public.order_items FOR INSERT WITH CHECK (true);

-- ==========================================
-- STEP 7: SOCIAL BOOST ORDERS TABLE
-- ==========================================
CREATE TABLE public.social_boost_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    payment_order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    order_id INTEGER DEFAULT 0,
    service_id INTEGER NOT NULL,
    service_name TEXT NOT NULL,
    category TEXT NOT NULL,
    target TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    price INTEGER NOT NULL,
    status TEXT DEFAULT 'pending_payment',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE social_boost_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all social boost" ON social_boost_orders FOR ALL USING (true);
CREATE INDEX idx_sbo_payment ON social_boost_orders(payment_order_id);
CREATE INDEX idx_sbo_user ON social_boost_orders(user_id);

-- ==========================================
-- STEP 8: PAYMENT SETTINGS TABLE
-- ==========================================
CREATE TABLE public.payment_settings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    provider_name TEXT NOT NULL UNIQUE,
    merchant_id TEXT,
    secret_key TEXT,
    is_active BOOLEAN DEFAULT false,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Payment settings viewable" ON public.payment_settings FOR SELECT USING (true);
CREATE POLICY "Payment settings insert" ON public.payment_settings FOR INSERT WITH CHECK (true);
CREATE POLICY "Payment settings update" ON public.payment_settings FOR UPDATE USING (true);

-- ==========================================
-- STEP 9: STORAGE BUCKET
-- ==========================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Admin Upload" ON storage.objects;
DROP POLICY IF EXISTS "Admin Delete" ON storage.objects;
DROP POLICY IF EXISTS "Allow all storage" ON storage.objects;

CREATE POLICY "Allow all storage" ON storage.objects FOR ALL USING (bucket_id = 'product-images');

-- ==========================================
-- STEP 10: DASHBOARD STATISTICS FUNCTIONS
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_dashboard_stats()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    result JSON;
    today_start TIMESTAMPTZ;
    week_ago TIMESTAMPTZ;
    month_ago TIMESTAMPTZ;
BEGIN
    today_start := DATE_TRUNC('day', NOW() AT TIME ZONE 'Asia/Jakarta');
    week_ago := today_start - INTERVAL '7 days';
    month_ago := today_start - INTERVAL '30 days';

    SELECT json_build_object(
        'total_products', (SELECT COUNT(*) FROM products WHERE parent_id IS NULL),
        'total_orders', (SELECT COUNT(*) FROM orders),
        'total_customers', (SELECT COUNT(*) FROM users WHERE is_admin = false),
        'total_revenue', COALESCE((SELECT SUM(total_amount) FROM orders WHERE status IN ('paid', 'completed')), 0),
        'pending_orders', (SELECT COUNT(*) FROM orders WHERE status = 'pending'),
        'completed_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('paid', 'completed')),
        'cancelled_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('cancelled', 'expired', 'failed')),
        'today_revenue', COALESCE((SELECT SUM(total_amount) FROM orders WHERE status IN ('paid', 'completed') AND created_at >= today_start), 0),
        'today_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('paid', 'completed') AND created_at >= today_start),
        'week_revenue', COALESCE((SELECT SUM(total_amount) FROM orders WHERE status IN ('paid', 'completed') AND created_at >= week_ago), 0),
        'week_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('paid', 'completed') AND created_at >= week_ago),
        'month_revenue', COALESCE((SELECT SUM(total_amount) FROM orders WHERE status IN ('paid', 'completed') AND created_at >= month_ago), 0),
        'month_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('paid', 'completed') AND created_at >= month_ago)
    ) INTO result;

    RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_daily_sales(days_count INTEGER DEFAULT 30)
RETURNS TABLE (
    sale_date DATE,
    total_revenue NUMERIC,
    total_orders BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    WITH date_series AS (
        SELECT generate_series(
            (CURRENT_DATE - (days_count - 1)),
            CURRENT_DATE,
            '1 day'::INTERVAL
        )::DATE AS sale_date
    ),
    daily_data AS (
        SELECT
            DATE(created_at AT TIME ZONE 'Asia/Jakarta') AS order_date,
            SUM(total_amount) AS revenue,
            COUNT(*) AS order_count
        FROM orders
        WHERE status IN ('paid', 'completed')
          AND created_at >= (CURRENT_DATE - days_count)
        GROUP BY DATE(created_at AT TIME ZONE 'Asia/Jakarta')
    )
    SELECT
        ds.sale_date,
        COALESCE(dd.revenue, 0) AS total_revenue,
        COALESCE(dd.order_count, 0) AS total_orders
    FROM date_series ds
    LEFT JOIN daily_data dd ON ds.sale_date = dd.order_date
    ORDER BY ds.sale_date;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_top_products(limit_count INTEGER DEFAULT 5)
RETURNS TABLE (
    product_id UUID,
    product_name TEXT,
    total_sold BIGINT,
    total_revenue NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        oi.product_id,
        p.name AS product_name,
        COUNT(oi.id) AS total_sold,
        COALESCE(SUM(oi.price), SUM(oi.price_at_time)) AS total_revenue
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status IN ('paid', 'completed')
    GROUP BY oi.product_id, p.name
    ORDER BY total_revenue DESC
    LIMIT limit_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_monthly_growth()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    result JSON;
    current_month_start TIMESTAMPTZ;
    prev_month_start TIMESTAMPTZ;
    prev_month_end TIMESTAMPTZ;
    current_revenue NUMERIC;
    prev_revenue NUMERIC;
    current_orders BIGINT;
    prev_orders BIGINT;
BEGIN
    current_month_start := DATE_TRUNC('month', NOW());
    prev_month_start := DATE_TRUNC('month', NOW() - INTERVAL '1 month');
    prev_month_end := current_month_start;

    SELECT COALESCE(SUM(total_amount), 0), COUNT(*)
    INTO current_revenue, current_orders
    FROM orders
    WHERE status IN ('paid', 'completed') AND created_at >= current_month_start;

    SELECT COALESCE(SUM(total_amount), 0), COUNT(*)
    INTO prev_revenue, prev_orders
    FROM orders
    WHERE status IN ('paid', 'completed')
      AND created_at >= prev_month_start AND created_at < prev_month_end;

    SELECT json_build_object(
        'current_month_revenue', current_revenue,
        'current_month_orders', current_orders,
        'prev_month_revenue', prev_revenue,
        'prev_month_orders', prev_orders,
        'revenue_growth', CASE WHEN prev_revenue > 0 THEN ROUND(((current_revenue - prev_revenue) / prev_revenue * 100)::NUMERIC, 2) ELSE 0 END,
        'order_growth', CASE WHEN prev_orders > 0 THEN ROUND(((current_orders - prev_orders)::NUMERIC / prev_orders * 100)::NUMERIC, 2) ELSE 0 END
    ) INTO result;

    RETURN result;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.get_dashboard_stats() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_sales(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_top_products(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_monthly_growth() TO anon, authenticated;

-- ==========================================
-- STEP 10.5: STOCK COUNT FUNCTION
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_product_stock_count(p_product_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    stock_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO stock_count
    FROM product_stocks
    WHERE product_id = p_product_id AND is_sold = false;
    
    RETURN COALESCE(stock_count, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_product_stock_count(UUID) TO anon, authenticated;

-- ==========================================
-- STEP 11: SEED DATA
-- ==========================================
INSERT INTO public.categories (name, slug) VALUES
    ('Elektronik', 'elektronik'),
    ('Pakaian', 'pakaian'),
    ('Aksesoris', 'aksesoris'),
    ('Voucher Game', 'voucher-game')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.payment_settings (provider_name, merchant_id, secret_key, is_active)
VALUES ('tokopay', '', '', false)
ON CONFLICT (provider_name) DO NOTHING;

-- ==========================================
-- STEP 12: ENABLE REALTIME
-- ==========================================
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION WHEN OTHERS THEN
    -- Table already in publication, ignore
END;
$$;

-- ==========================================
-- VERIFICATION
-- ==========================================
SELECT 'Setup complete!' AS status;
SELECT COUNT(*) AS categories_count FROM categories;
SELECT * FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
