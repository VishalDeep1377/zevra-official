-- Add nullable phone column to public.member_applications for membership applications
ALTER TABLE public.member_applications
ADD COLUMN IF NOT EXISTS phone TEXT;
