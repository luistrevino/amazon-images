-- Debug: Check slot_type values in both tables
SELECT 'image_rules' as table_name, slot_type, fal_model, active 
FROM image_rules 
ORDER BY slot_number;

SELECT 'image_slots' as table_name, slot_type, COUNT(*) as count 
FROM image_slots 
GROUP BY slot_type;
