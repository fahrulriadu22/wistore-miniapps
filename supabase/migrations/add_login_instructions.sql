-- Add login_instructions column to products table
-- This column stores the login instructions/guide for each product
-- which will be displayed in order details and sent via email invoice

ALTER TABLE products ADD COLUMN IF NOT EXISTS login_instructions TEXT;

-- Add comment to describe the column
COMMENT ON COLUMN products.login_instructions IS 'Login instructions/guide for the product that will be shown to customers after purchase';
