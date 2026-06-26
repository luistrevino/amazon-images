-- Add view_type column to product_photos table
ALTER TABLE public.product_photos 
ADD COLUMN IF NOT EXISTS view_type TEXT DEFAULT 'front';

-- Add a comment explaining the view types
COMMENT ON COLUMN public.product_photos.view_type IS 'Type of product view: front, back, side, top, bottom, package, detail, lifestyle, other';
