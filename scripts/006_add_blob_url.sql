-- Add blob_url column to product_photos for fal.ai image generation
ALTER TABLE public.product_photos 
ADD COLUMN IF NOT EXISTS blob_url TEXT;

-- Add generated_image_url column to image_slots if not exists
ALTER TABLE public.image_slots 
ADD COLUMN IF NOT EXISTS generated_image_url TEXT;
