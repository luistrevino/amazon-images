-- Add language column to projects table
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en';

-- Add comment
COMMENT ON COLUMN projects.language IS 'Language code for the project (en, es, de, fr, it, pt, ja, zh)';

-- Update existing projects to have English as default
UPDATE projects SET language = 'en' WHERE language IS NULL;
