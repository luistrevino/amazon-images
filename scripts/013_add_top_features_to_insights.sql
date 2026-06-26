-- Add top_3_features and reviews_analyzed columns to insights table
ALTER TABLE insights 
ADD COLUMN IF NOT EXISTS top_3_features JSONB DEFAULT '[]'::jsonb;

ALTER TABLE insights 
ADD COLUMN IF NOT EXISTS reviews_analyzed INTEGER DEFAULT 0;

-- Add comment to explain the columns
COMMENT ON COLUMN insights.top_3_features IS 'Top 3 most relevant features to highlight: either positive features or how the product solves negative feedback';
COMMENT ON COLUMN insights.reviews_analyzed IS 'Total number of reviews analyzed for this insight';
