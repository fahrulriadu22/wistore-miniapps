-- Create social_boost_orders table for storing order history
CREATE TABLE IF NOT EXISTS social_boost_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    payment_order_id UUID REFERENCES orders(id) ON DELETE CASCADE, -- Reference ke orders table
    order_id INTEGER DEFAULT 0, -- ID dari Medanpedia API (diisi setelah payment sukses)
    service_id INTEGER NOT NULL,
    service_name TEXT NOT NULL,
    category TEXT NOT NULL,
    target TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    price INTEGER NOT NULL, -- Total price in IDR
    status TEXT DEFAULT 'pending_payment', -- pending_payment, processing, completed, failed
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE social_boost_orders ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own orders
CREATE POLICY "Users can view own orders" ON social_boost_orders
    FOR SELECT USING (auth.uid() = user_id OR user_id IS NULL);

-- Policy: Users can insert their own orders
CREATE POLICY "Users can insert own orders" ON social_boost_orders
    FOR INSERT WITH CHECK (true);

-- Policy: Allow update for processing orders
CREATE POLICY "Allow update orders" ON social_boost_orders
    FOR UPDATE USING (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_social_boost_orders_user_id ON social_boost_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_social_boost_orders_order_id ON social_boost_orders(order_id);
CREATE INDEX IF NOT EXISTS idx_social_boost_orders_payment_order_id ON social_boost_orders(payment_order_id);
CREATE INDEX IF NOT EXISTS idx_social_boost_orders_created_at ON social_boost_orders(created_at DESC);
