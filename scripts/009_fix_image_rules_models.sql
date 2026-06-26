-- Check current image_rules and update models based on slot_type

-- First, let's see what we have (this will show in the execution output)
SELECT slot_type, fal_model, display_name FROM image_rules ORDER BY slot_number;

-- Now update each slot_type with the correct model
-- Using CASE to update all at once
UPDATE image_rules
SET fal_model = CASE slot_type
  WHEN 'main' THEN 'fal-ai/bria/product-shot'
  WHEN 'lifestyle' THEN 'fal-ai/flux-pro/v1.1'
  WHEN 'infographic' THEN 'fal-ai/ideogram/v3'
  WHEN 'size_scale' THEN 'fal-ai/flux/schnell'
  WHEN 'packaging' THEN 'fal-ai/bria/product-shot'
  WHEN 'detail' THEN 'fal-ai/flux-pro/v1.1'
  WHEN 'social_proof' THEN 'fal-ai/recraft-v3'
  ELSE fal_model
END,
model_description = CASE slot_type
  WHEN 'main' THEN 'Bria Product Shot - Best for placing products in scenes while preserving appearance'
  WHEN 'lifestyle' THEN 'Flux Pro - Best for photorealistic lifestyle scenes'
  WHEN 'infographic' THEN 'Ideogram V3 - Best for text rendering in infographics'
  WHEN 'size_scale' THEN 'Flux Schnell - Fast generation for size comparisons'
  WHEN 'packaging' THEN 'Bria Product Shot - Best for packaging presentations'
  WHEN 'detail' THEN 'Flux Pro - High detail for close-up shots'
  WHEN 'social_proof' THEN 'Recraft V3 - Best for clean graphics with text and icons'
  ELSE model_description
END
WHERE slot_type IN ('main', 'lifestyle', 'infographic', 'size_scale', 'packaging', 'detail', 'social_proof');

-- Verify the update
SELECT slot_type, fal_model, display_name FROM image_rules ORDER BY slot_number;
