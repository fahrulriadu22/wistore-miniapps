-- Create notifications table for LOCAL database (without auth schema)
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- Reference to users table, not auth.users
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('order', 'payment', 'delivery', 'system')),
    metadata JSONB DEFAULT '{}',
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    read_at TIMESTAMP WITH TIME ZONE,
    
    -- Add foreign key to local users table
    CONSTRAINT fk_notifications_user 
        FOREIGN KEY (user_id) 
        REFERENCES users(id) 
        ON DELETE CASCADE
);

-- For local dev, we don't need RLS (Row Level Security)
-- But we'll create it anyway for consistency
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Simple policy for local development
CREATE POLICY "Enable all access for local development" ON notifications
    FOR ALL USING (true);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read) WHERE NOT is_read;

-- Insert sample notifications for testing
INSERT INTO notifications (user_id, title, message, type, is_read) VALUES
(
    (SELECT id FROM users LIMIT 1),
    'Selamat Datang di WiStore!',
    'Terima kasih telah bergabung dengan WiStore. Nikmati layanan terbaik kami.',
    'system',
    false
),
(
    (SELECT id FROM users LIMIT 1),
    'Panduan Penggunaan',
    'Pelajari cara menggunakan semua fitur WiStore di halaman FAQ.',
    'system',
    false
),
(
    (SELECT id FROM users LIMIT 1),
    'Promo Social Boost',
    'Dapatkan diskon 10% untuk pembelian pertama Social Boost!',
    'system',
    false
)
ON CONFLICT DO NOTHING;

-- Create order_terms_acceptance table
CREATE TABLE IF NOT EXISTS order_terms_acceptance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    accepted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ip_address TEXT,
    user_agent TEXT,
    
    UNIQUE(order_id, user_id)
);

-- Create index
CREATE INDEX IF NOT EXISTS idx_order_terms_order_id ON order_terms_acceptance(order_id);
CREATE INDEX IF NOT EXISTS idx_order_terms_user_id ON order_terms_acceptance(user_id);

-- Verify tables
SELECT 
    'notifications' as table_name, 
    COUNT(*) as row_count 
FROM notifications
UNION ALL
SELECT 
    'order_terms_acceptance', 
    COUNT(*) 
FROM order_terms_acceptance;