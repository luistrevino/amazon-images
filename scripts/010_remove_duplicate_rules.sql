-- Remove duplicate image_rules rows, keeping the one with the most recent update
-- or the one the user has configured

-- First, delete duplicates keeping only the row with the latest updated_at for each slot_type
DELETE FROM image_rules
WHERE id NOT IN (
  SELECT DISTINCT ON (slot_type) id
  FROM image_rules
  ORDER BY slot_type, updated_at DESC NULLS LAST
);

-- Add unique constraint to prevent future duplicates
ALTER TABLE image_rules DROP CONSTRAINT IF EXISTS image_rules_slot_type_unique;
ALTER TABLE image_rules ADD CONSTRAINT image_rules_slot_type_unique UNIQUE (slot_type);

-- Verify the fix
SELECT slot_type, fal_model, display_name, updated_at FROM image_rules ORDER BY slot_number;
