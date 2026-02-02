-- ============================================
-- STATISTICS SQL FUNCTIONS
-- ============================================
-- Jalankan SQL ini di Supabase SQL Editor
-- Untuk fungsi-fungsi statistik yang lebih optimal
-- ============================================

-- ============================================
-- 1. GET DASHBOARD STATISTICS
-- ============================================
-- Fungsi untuk mendapatkan statistik dashboard dalam satu query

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
        'total_products', (SELECT COUNT(*) FROM products),
        'total_orders', (SELECT COUNT(*) FROM orders),
        'total_customers', (SELECT COUNT(*) FROM users WHERE is_admin = FALSE),
        'total_revenue', COALESCE((SELECT SUM(total_amount) FROM orders WHERE status IN ('paid', 'completed')), 0),
        'pending_orders', (SELECT COUNT(*) FROM orders WHERE status = 'pending'),
        'completed_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('paid', 'completed')),
        'cancelled_orders', (SELECT COUNT(*) FROM orders WHERE status IN ('cancelled', 'expired')),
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

-- ============================================
-- 2. GET DAILY SALES DATA
-- ============================================
-- Fungsi untuk mendapatkan data penjualan harian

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
    daily_orders AS (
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
        COALESCE(do.revenue, 0) AS total_revenue,
        COALESCE(do.order_count, 0) AS total_orders
    FROM date_series ds
    LEFT JOIN daily_orders do ON ds.sale_date = do.order_date
    ORDER BY ds.sale_date;
END;
$$;

-- ============================================
-- 3. GET TOP SELLING PRODUCTS
-- ============================================
-- Fungsi untuk mendapatkan produk terlaris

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
        SUM(oi.price) AS total_revenue
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status IN ('paid', 'completed')
    GROUP BY oi.product_id, p.name
    ORDER BY total_revenue DESC
    LIMIT limit_count;
END;
$$;

-- ============================================
-- 4. GET MONTHLY COMPARISON (Growth)
-- ============================================
-- Fungsi untuk menghitung pertumbuhan bulan ini vs bulan lalu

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

    -- Current month stats
    SELECT 
        COALESCE(SUM(total_amount), 0),
        COUNT(*)
    INTO current_revenue, current_orders
    FROM orders
    WHERE status IN ('paid', 'completed')
      AND created_at >= current_month_start;

    -- Previous month stats
    SELECT 
        COALESCE(SUM(total_amount), 0),
        COUNT(*)
    INTO prev_revenue, prev_orders
    FROM orders
    WHERE status IN ('paid', 'completed')
      AND created_at >= prev_month_start
      AND created_at < prev_month_end;

    SELECT json_build_object(
        'current_month_revenue', current_revenue,
        'current_month_orders', current_orders,
        'prev_month_revenue', prev_revenue,
        'prev_month_orders', prev_orders,
        'revenue_growth', CASE 
            WHEN prev_revenue > 0 THEN ROUND(((current_revenue - prev_revenue) / prev_revenue * 100)::NUMERIC, 2)
            ELSE 0 
        END,
        'order_growth', CASE 
            WHEN prev_orders > 0 THEN ROUND(((current_orders - prev_orders)::NUMERIC / prev_orders * 100)::NUMERIC, 2)
            ELSE 0 
        END
    ) INTO result;

    RETURN result;
END;
$$;

-- ============================================
-- 5. GET HOURLY SALES (Today)
-- ============================================
-- Fungsi untuk melihat penjualan per jam hari ini

CREATE OR REPLACE FUNCTION public.get_hourly_sales_today()
RETURNS TABLE (
    hour_of_day INTEGER,
    total_revenue NUMERIC,
    total_orders BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    WITH hours AS (
        SELECT generate_series(0, 23) AS hour_of_day
    ),
    hourly_orders AS (
        SELECT 
            EXTRACT(HOUR FROM created_at AT TIME ZONE 'Asia/Jakarta')::INTEGER AS order_hour,
            SUM(total_amount) AS revenue,
            COUNT(*) AS order_count
        FROM orders
        WHERE status IN ('paid', 'completed')
          AND DATE(created_at AT TIME ZONE 'Asia/Jakarta') = CURRENT_DATE
        GROUP BY EXTRACT(HOUR FROM created_at AT TIME ZONE 'Asia/Jakarta')
    )
    SELECT 
        h.hour_of_day,
        COALESCE(ho.revenue, 0) AS total_revenue,
        COALESCE(ho.order_count, 0) AS total_orders
    FROM hours h
    LEFT JOIN hourly_orders ho ON h.hour_of_day = ho.order_hour
    ORDER BY h.hour_of_day;
END;
$$;

-- ============================================
-- GRANT PERMISSIONS
-- ============================================

GRANT EXECUTE ON FUNCTION public.get_dashboard_stats() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_sales(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_top_products(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_monthly_growth() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_hourly_sales_today() TO anon, authenticated;

-- ============================================
-- USAGE EXAMPLES
-- ============================================

-- Get dashboard stats
-- SELECT get_dashboard_stats();

-- Get daily sales for last 7 days
-- SELECT * FROM get_daily_sales(7);

-- Get daily sales for last 30 days
-- SELECT * FROM get_daily_sales(30);

-- Get top 5 selling products
-- SELECT * FROM get_top_products(5);

-- Get monthly growth comparison
-- SELECT get_monthly_growth();

-- Get hourly sales for today
-- SELECT * FROM get_hourly_sales_today();

-- ============================================
-- EXAMPLE RESPONSES
-- ============================================

-- get_dashboard_stats() returns:
-- {
--   "total_products": 25,
--   "total_orders": 150,
--   "total_customers": 50,
--   "total_revenue": 7500000,
--   "pending_orders": 5,
--   "completed_orders": 140,
--   "cancelled_orders": 5,
--   "today_revenue": 250000,
--   "today_orders": 3,
--   "week_revenue": 1500000,
--   "week_orders": 20,
--   "month_revenue": 5000000,
--   "month_orders": 75
-- }

-- get_daily_sales(7) returns:
-- | sale_date  | total_revenue | total_orders |
-- |------------|---------------|--------------|
-- | 2026-01-24 | 150000        | 2            |
-- | 2026-01-25 | 300000        | 4            |
-- | 2026-01-26 | 0             | 0            |
-- | ...        | ...           | ...          |
