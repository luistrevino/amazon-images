export interface Profile {
  id: string
  email: string | null
  full_name: string | null
  credits: number
  is_admin: boolean
  created_at: string
  updated_at: string
}

export type ProjectStatus =
  | 'draft'
  | 'uploading'
  | 'scraping'
  | 'scraped'
  | 'analyzing'
  | 'analyzed'
  | 'features'
  | 'brief_ready'
  | 'briefs_ready'
  | 'reviewing'
  | 'generating'
  | 'images_ready'
  | 'completed'

export interface Project {
  id: string
  user_id: string
  name: string
  status: ProjectStatus
  /** Optional: products not yet listed on Amazon are created with title + description instead. */
  main_asin: string | null
  competitor_asins: string[]
  /** Free-form product title/summary used when there is no main_asin (G1). */
  product_summary: string | null
  /** Benefits + features description used when there is no main_asin (G1). */
  product_description: string | null
  /** Units per pack for multipack products (used to communicate "N pack"). */
  pack_quantity: number | null
  /** Conversational summary of the recommended image set, shown on the briefs page (D5). */
  brief_summary: string | null
  marketplace: string
  language: string
  created_at: string
  updated_at: string
}

export interface ProductPhoto {
  id: string
  project_id: string
  blob_pathname: string
  blob_url: string | null
  original_filename: string | null
  view_type: string | null
  /** User marks one photo as the main/primary reference. */
  is_primary: boolean
  /** Optional free-text note from the user about this photo. */
  user_note: string | null
  /** Photo type inferred by vision analysis (product, primary_packaging, in_use, detail, ...). */
  ai_classification: string | null
  /** Short description inferred by vision analysis. */
  ai_note: string | null
  created_at: string
}

export const PHOTO_AI_CLASSIFICATIONS = [
  'product',
  'primary_packaging',
  'secondary_packaging',
  'tertiary_packaging',
  'display',
  'in_use',
  'detail',
  'contents',
  'other',
] as const

export type PhotoAiClassification = typeof PHOTO_AI_CLASSIFICATIONS[number]

export const PHOTO_VIEW_TYPES = [
  'front',
  'back', 
  'side',
  'top',
  'bottom',
  'package',
  'detail',
  'lifestyle',
  'contents',
  'other',
] as const

export type PhotoViewType = typeof PHOTO_VIEW_TYPES[number]

export interface AmazonData {
  id: string
  project_id: string
  asin: string
  is_competitor: boolean
  product_title: string | null
  product_description: string | null
  bullet_points: string[]
  price: string | null
  rating: number | null
  review_count: number | null
  reviews: AmazonReview[]
  images: string[]
  scraped_at: string
}

export interface AmazonReview {
  title: string
  body: string
  rating: number
  author: string
  date: string
  verified: boolean
}

export interface Insights {
  id: string
  project_id: string
  loves: InsightItem[]
  hates: InsightItem[]
  desires: InsightItem[]
  opportunities: InsightItem[]
  key_features: string[]
  top_3_features: unknown[]
  target_demographic: string | null
  competitive_advantages: string[]
  pain_points: string[]
  emotional_triggers: string[]
  use_cases: string[]
  reviews_analyzed: number | null
  /** Features the competition promotes (extracted from titles/bullets/descriptions). C1. */
  competitor_features: CompetitorFeature[]
  /** Features we recommend highlighting, with justification. C1. */
  recommended_features: RecommendedFeature[]
  /** Features the user confirmed/edited in the features step (D2). */
  confirmed_features: ConfirmedFeature[]
  raw_analysis: string | null
  created_at: string
}

/** Alias kept for existing imports. */
export type Insight = Insights

export interface CompetitorFeature {
  feature: string
  /** Where competitors communicate it: title, bullets, description, images. */
  communicated_in?: string
  description?: string
}

export interface RecommendedFeature {
  feature: string
  justification: string
  /** Whether this addresses a competitor gap or a customer pain point. */
  source?: string
}

export interface ConfirmedFeature {
  feature: string
  /** User decision in the features step. */
  include: boolean
  note?: string
}

export interface InsightItem {
  title: string
  description: string
  frequency?: number
  sentiment_score?: number
}

export interface ImageSlot {
  id: string
  project_id: string
  slot_number: number
  slot_type: string
  brief: string | null
  user_notes: string | null
  approved: boolean
  generated_image_pathname: string | null
  /** Actual column written by the generation route (see migration 006). */
  generated_image_url: string | null
  generation_prompt: string | null
  /** "Platicada" justification shown to the user (D5). */
  justification: string | null
  /** Whether the AI recommended this image for this product (D1). */
  recommended: boolean
  /** User choice to generate or skip this image (D3). */
  include_in_generation: boolean
  /** Variants generated for the main image (F1). */
  generated_variants: string[]
  /** Index of the variant the user selected (F1). */
  selected_variant: number | null
  created_at: string
  updated_at: string
}

export interface ImageRule {
  id: string
  slot_type: string
  slot_number: number
  display_name: string
  description: string | null
  amazon_guidelines: string | null
  best_practices: string | null
  prompt_template: string | null
  fal_model: string | null
  model_description: string | null
  preferred_photo_view: string | null
  active: boolean
  updated_at: string
}

// Available models for image generation
export const IMAGE_MODELS = [
  { id: 'fal-ai/bria/product-shot', name: 'Bria Product Shot', description: 'Best for product photography with background replacement', provider: 'fal' },
  { id: 'fal-ai/flux-pro/v1.1', name: 'Flux Pro v1.1', description: 'High quality general purpose image generation', provider: 'fal' },
  { id: 'fal-ai/flux/schnell', name: 'Flux Schnell', description: 'Fast generation, good for quick iterations', provider: 'fal' },
  { id: 'fal-ai/ideogram/v3', name: 'Ideogram V3', description: 'Best for text rendering and infographics', provider: 'fal' },
  { id: 'fal-ai/recraft-v3', name: 'Recraft V3', description: 'Great for illustrations and graphics with text', provider: 'fal' },
  { id: 'fal-ai/flux-pro/v1.1/ultra', name: 'Flux Pro Ultra', description: 'Highest quality, slower generation', provider: 'fal' },
  { id: 'openai/gpt-image-2', name: 'GPT Image 2 (OpenAI)', description: 'OpenAI DALL-E 3 successor, excellent quality and prompt following', provider: 'openai' },
] as const

// Keep FAL_MODELS for backwards compatibility
export const FAL_MODELS = IMAGE_MODELS

export type FalModelId = typeof FAL_MODELS[number]['id']

export interface CreditPackage {
  id: string
  name: string
  credits: number
  price_cents: number
  stripe_price_id: string | null
  description: string | null
  active: boolean
  created_at: string
}

export interface Purchase {
  id: string
  user_id: string
  package_id: string | null
  credits_purchased: number
  amount_cents: number
  stripe_session_id: string | null
  stripe_payment_intent_id: string | null
  created_at: string
}

export interface Download {
  id: string
  user_id: string
  image_slot_id: string
  credits_used: number
  created_at: string
}

// Marketplace options
export const MARKETPLACES = [
  { code: 'com', name: 'United States', domain: 'amazon.com' },
  { code: 'co.uk', name: 'United Kingdom', domain: 'amazon.co.uk' },
  { code: 'de', name: 'Germany', domain: 'amazon.de' },
  { code: 'fr', name: 'France', domain: 'amazon.fr' },
  { code: 'it', name: 'Italy', domain: 'amazon.it' },
  { code: 'es', name: 'Spain', domain: 'amazon.es' },
  { code: 'co.jp', name: 'Japan', domain: 'amazon.co.jp' },
  { code: 'in', name: 'India', domain: 'amazon.in' },
  { code: 'ca', name: 'Canada', domain: 'amazon.ca' },
  { code: 'com.mx', name: 'Mexico', domain: 'amazon.com.mx' },
  { code: 'com.au', name: 'Australia', domain: 'amazon.com.au' },
] as const

export type MarketplaceCode = typeof MARKETPLACES[number]['code']

// Language options for project content generation
export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'de', name: 'German' },
  { code: 'fr', name: 'French' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ko', name: 'Korean' },
  { code: 'nl', name: 'Dutch' },
  { code: 'pl', name: 'Polish' },
  { code: 'sv', name: 'Swedish' },
] as const

export type LanguageCode = typeof LANGUAGES[number]['code']

// Project status labels
export const PROJECT_STATUS_LABELS: Record<Project['status'], string> = {
  draft: 'Draft',
  uploading: 'Uploading Photos',
  scraping: 'Scraping Data',
  scraped: 'Data Scraped',
  analyzing: 'Analyzing Reviews',
  analyzed: 'Analyzed',
  features: 'Confirming Features',
  brief_ready: 'Plan Ready',
  briefs_ready: 'Plan Ready',
  reviewing: 'In Review',
  generating: 'Generating Images',
  images_ready: 'Images Ready',
  completed: 'Completed',
}

// Slot type labels
export const SLOT_TYPES = [
  'main',
  'lifestyle',
  'infographic',
  'size_scale',
  'packaging',
  'detail',
  'social_proof',
] as const

export type SlotType = typeof SLOT_TYPES[number]

// ============================================
// SOCIAL CONTENT SYSTEM TYPES
// ============================================

export const SOCIAL_PLATFORMS = [
  { code: 'instagram', name: 'Instagram' },
  { code: 'tiktok', name: 'TikTok' },
  { code: 'linkedin', name: 'LinkedIn' },
  { code: 'twitter', name: 'Twitter/X' },
] as const

export type SocialPlatform = typeof SOCIAL_PLATFORMS[number]['code']

export interface SocialProject {
  id: string
  user_id: string
  name: string
  platform: SocialPlatform
  language: string
  status: 'questionnaire' | 'analyzing' | 'briefing' | 'generating' | 'completed'
  created_at: string
  updated_at: string
}

export const SOCIAL_PROJECT_STATUS_LABELS: Record<SocialProject['status'], string> = {
  questionnaire: 'Brand Questionnaire',
  analyzing: 'Analyzing Accounts',
  briefing: 'Creating Briefs',
  generating: 'Generating Content',
  completed: 'Completed',
}

export interface BrandQuestionnaire {
  id: string
  social_project_id: string
  unique_positioning: string | null
  main_objections: string | null
  emotional_triggers: string | null
  proof_points: string | null
  content_gaps: string | null
  created_at: string
  updated_at: string
}

export interface AccountAnalysis {
  id: string
  social_project_id: string
  account_handle: string
  account_type: 'own' | 'competitor'
  platform: string
  follower_count: number | null
  following_count: number | null
  post_count: number | null
  bio: string | null
  content_themes: string[]
  posting_frequency: string | null
  top_performing_content: unknown[]
  content_gaps: string[]
  tone_analysis: string | null
  engagement_patterns: Record<string, unknown>
  scraped_posts: unknown[]
  analyzed_at: string | null
  created_at: string
  updated_at: string
}

export interface BrandProfile {
  id: string
  social_project_id: string
  brand_voice: string | null
  key_differentiators: string[]
  content_pillars: string[]
  objection_handlers: Array<{ objection: string; handler: string }>
  competitor_gaps: string[]
  emotional_hooks: string[]
  proof_elements: string[]
  recommended_formats: string[]
  posting_strategy: string | null
  created_at: string
  updated_at: string
}

export interface ContentFormat {
  id: string
  name: string
  description: string | null
  platform: string
  credit_cost: number
  specifications: {
    type: 'single' | 'story' | 'carousel' | 'cover'
    dimensions: string
    slides: number
  }
  active: boolean
  created_at: string
}

export interface ContentBrief {
  id: string
  social_project_id: string
  format_id: string | null
  title: string
  strategic_reason: string
  gap_addressed: string | null
  hook: string | null
  key_message: string | null
  call_to_action: string | null
  visual_direction: string | null
  copy_suggestions: string[]
  slide_briefs: Array<{
    slide_number: number
    content: string
    visual_direction: string
  }>
  status: 'draft' | 'approved' | 'generating' | 'completed'
  sort_order: number
  created_at: string
  updated_at: string
  format?: ContentFormat
}

export interface GeneratedContent {
  id: string
  brief_id: string
  social_project_id: string
  image_urls: string[]
  caption: string | null
  hashtags: string[]
  credits_used: number
  generation_model: string | null
  generation_params: Record<string, unknown>
  created_at: string
}

export const BRAND_QUESTIONS = [
  {
    key: 'unique_positioning',
    question: 'What makes your brand/product genuinely different from competitors?',
    placeholder: 'Think beyond features. What unique perspective, story, or approach do you bring?',
  },
  {
    key: 'main_objections',
    question: 'What are the top 3 objections or doubts customers have before buying?',
    placeholder: 'Price concerns, quality doubts, "do I really need this?", comparison to alternatives...',
  },
  {
    key: 'emotional_triggers',
    question: 'What emotions do your best customers feel when they use your product?',
    placeholder: 'Confidence, relief, excitement, belonging, pride, peace of mind...',
  },
  {
    key: 'proof_points',
    question: 'What proof do you have that your product works?',
    placeholder: 'Customer testimonials, numbers, before/after results, awards, certifications...',
  },
  {
    key: 'content_gaps',
    question: 'What does your competition never talk about that you could own?',
    placeholder: 'Topics they avoid, angles they miss, customer concerns they ignore...',
  },
] as const
