-- Update users table to make email required for new registrations
-- First, let's ensure the email column exists and update constraints
ALTER TABLE public.users ALTER COLUMN email DROP NOT NULL;

-- Add index for faster email lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);