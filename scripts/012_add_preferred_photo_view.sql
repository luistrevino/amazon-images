-- Add preferred_photo_view column to image_rules
-- This specifies which product photo view type should be used for each slot type

ALTER TABLE image_rules 
ADD COLUMN IF NOT EXISTS preferred_photo_view TEXT DEFAULT 'front';

-- Update with sensible defaults for each slot type
UPDATE image_rules SET preferred_photo_view = 'front' WHERE slot_type = 'main';
UPDATE image_rules SET preferred_photo_view = 'lifestyle' WHERE slot_type = 'lifestyle';
UPDATE image_rules SET preferred_photo_view = 'front' WHERE slot_type = 'infographic';
UPDATE image_rules SET preferred_photo_view = 'detail' WHERE slot_type = 'detail';
UPDATE image_rules SET preferred_photo_view = 'package' WHERE slot_type = 'packaging';
UPDATE image_rules SET preferred_photo_view = 'front' WHERE slot_type = 'social_proof';

-- Verify
SELECT slot_type, preferred_photo_view, fal_model FROM image_rules ORDER BY slot_number;
