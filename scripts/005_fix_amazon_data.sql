-- Fix amazon_data table and add unique constraint for upsert
-- Also add missing columns to insights table

-- Add unique constraint for project_id + asin (needed for upsert)
ALTER TABLE public.amazon_data 
  DROP CONSTRAINT IF EXISTS amazon_data_project_asin_unique;

ALTER TABLE public.amazon_data 
  ADD CONSTRAINT amazon_data_project_asin_unique UNIQUE (project_id, asin);

-- Add marketplace column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'amazon_data' 
    AND column_name = 'marketplace'
  ) THEN
    ALTER TABLE public.amazon_data ADD COLUMN marketplace TEXT;
  END IF;
END $$;

-- Add raw_data column if it doesn't exist  
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'amazon_data' 
    AND column_name = 'raw_data'
  ) THEN
    ALTER TABLE public.amazon_data ADD COLUMN raw_data JSONB DEFAULT '{}';
  END IF;
END $$;

-- Add unique constraint on insights.project_id for upsert
ALTER TABLE public.insights
  DROP CONSTRAINT IF EXISTS insights_project_id_unique;

ALTER TABLE public.insights
  ADD CONSTRAINT insights_project_id_unique UNIQUE (project_id);

-- Add missing columns to insights table
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'insights' 
    AND column_name = 'key_features'
  ) THEN
    ALTER TABLE public.insights ADD COLUMN key_features JSONB DEFAULT '[]';
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'insights' 
    AND column_name = 'target_demographic'
  ) THEN
    ALTER TABLE public.insights ADD COLUMN target_demographic TEXT;
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'insights' 
    AND column_name = 'competitive_advantages'
  ) THEN
    ALTER TABLE public.insights ADD COLUMN competitive_advantages JSONB DEFAULT '[]';
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'insights' 
    AND column_name = 'pain_points'
  ) THEN
    ALTER TABLE public.insights ADD COLUMN pain_points JSONB DEFAULT '[]';
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'insights' 
    AND column_name = 'emotional_triggers'
  ) THEN
    ALTER TABLE public.insights ADD COLUMN emotional_triggers JSONB DEFAULT '[]';
  END IF;
END $$;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'insights' 
    AND column_name = 'use_cases'
  ) THEN
    ALTER TABLE public.insights ADD COLUMN use_cases JSONB DEFAULT '[]';
  END IF;
END $$;
