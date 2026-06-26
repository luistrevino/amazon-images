-- Add model configuration to image_rules table
ALTER TABLE public.image_rules 
ADD COLUMN IF NOT EXISTS fal_model TEXT DEFAULT 'fal-ai/flux/schnell';

-- Add model description column
ALTER TABLE public.image_rules 
ADD COLUMN IF NOT EXISTS model_description TEXT;

-- Update default models based on slot type (best model for each use case)
UPDATE public.image_rules SET 
  fal_model = 'fal-ai/bria/product-shot',
  model_description = 'Bria Product Shot - Best for placing products in scenes while preserving appearance'
WHERE slot_type = 'main';

UPDATE public.image_rules SET 
  fal_model = 'fal-ai/flux-pro/v1.1',
  model_description = 'Flux Pro - Best for photorealistic lifestyle scenes'
WHERE slot_type = 'lifestyle';

UPDATE public.image_rules SET 
  fal_model = 'fal-ai/ideogram/v3',
  model_description = 'Ideogram V3 - Best for text rendering in infographics'
WHERE slot_type = 'infographic';

UPDATE public.image_rules SET 
  fal_model = 'fal-ai/flux/schnell',
  model_description = 'Flux Schnell - Fast generation for size comparisons'
WHERE slot_type = 'size_scale';

UPDATE public.image_rules SET 
  fal_model = 'fal-ai/bria/product-shot',
  model_description = 'Bria Product Shot - Best for packaging presentations'
WHERE slot_type = 'packaging';

UPDATE public.image_rules SET 
  fal_model = 'fal-ai/flux-pro/v1.1',
  model_description = 'Flux Pro - High detail for close-up shots'
WHERE slot_type = 'detail';

UPDATE public.image_rules SET 
  fal_model = 'fal-ai/recraft/v3',
  model_description = 'Recraft V3 - Best for clean graphics with text and icons'
WHERE slot_type = 'social_proof';
