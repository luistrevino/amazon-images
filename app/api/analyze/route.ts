import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateText } from 'ai'
import { gateway } from '@ai-sdk/gateway'

interface AnalyzeRequest {
  projectId: string
}

const ANALYSIS_PROMPT = `You are an expert Amazon product analyst. Analyze the following product data and ALL customer reviews thoroughly to extract actionable insights for product photography.

IMPORTANT: All your analysis output (themes, descriptions, suggestions, etc.) MUST be written in {LANGUAGE}.

Product Data:
{PRODUCT_DATA}

Customer Reviews (analyze ALL of them):
{REVIEWS}

Total Reviews to Analyze: {REVIEW_COUNT}

Provide a comprehensive analysis in the following JSON format. ALL text values must be in {LANGUAGE}:
{
  "loves": [
    {
      "theme": "Brief theme title",
      "description": "What customers love about this aspect",
      "frequency": "How often this is mentioned (high/medium/low)",
      "mention_count": 0,
      "visual_suggestion": "How to highlight this in product photography"
    }
  ],
  "hates": [
    {
      "theme": "Brief theme title", 
      "description": "What customers dislike or complain about",
      "frequency": "How often this is mentioned (high/medium/low)",
      "mention_count": 0,
      "visual_solution": "How to address or counter this concern in images"
    }
  ],
  "desires": [
    {
      "theme": "Brief theme title",
      "description": "What customers wish the product had or did better",
      "frequency": "How often this is mentioned (high/medium/low)",
      "mention_count": 0,
      "visual_opportunity": "How to showcase improvements or solutions"
    }
  ],
  "top_3_features": [
    {
      "feature": "Feature name or benefit",
      "type": "positive | solves_negative",
      "description": "Why this is the most important feature to highlight",
      "source": "What reviews/feedback this is based on",
      "visual_recommendation": "How to showcase this in product imagery"
    }
  ],
  "key_features": ["List of most important features to highlight"],
  "target_demographic": "Description of the ideal customer based on reviews",
  "competitive_advantages": ["What makes this product stand out"],
  "pain_points_to_address": ["Main concerns to address in imagery"],
  "emotional_triggers": ["Emotions that drive purchase decisions"],
  "use_cases": ["Primary ways customers use the product"],
  "competitor_features": [
    {
      "feature": "A feature/benefit the COMPETITORS promote (e.g. water resistant, double zipper, 100% natural)",
      "communicated_in": "Where they communicate it: title | bullets | description",
      "description": "What they claim and why it seems to matter to buyers"
    }
  ],
  "recommended_features": [
    {
      "feature": "A feature WE should highlight in this product's images",
      "justification": "Why — based on competitor gaps, customer loves/desires, or pain points",
      "source": "competitor_gap | customer_love | pain_point"
    }
  ]
}

IMPORTANT for top_3_features:
- Identify the 3 MOST RELEVANT features based on review frequency and impact
- Include both positive features customers love AND features that solve common complaints
- For "solves_negative" type: explain how the product addresses a common pain point
- Rank them by importance for product photography
- Be specific about visual recommendations

IMPORTANT for competitor_features and recommended_features:
- competitor_features: extract the attributes competitors ENALTECEN/promote, reading their
  titles, bullet points and descriptions (NOT their images). These are pure information.
- recommended_features: propose what THIS product should highlight. Do NOT assume our
  product has an attribute just because a competitor does — flag it as something to CONFIRM
  with the seller when it is not evidenced in our own product data.
- Do NOT invent attributes the product does not have, and do NOT copy competitors' image
  style/format — use the competition only as information about what matters to buyers.

Analyze ALL reviews thoroughly and provide specific, actionable insights for creating compelling Amazon listing images.`

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { projectId }: AnalyzeRequest = await request.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID required' }, { status: 400 })
    }

    // Get project to check language setting and own-product info (G1)
    const { data: project } = await supabase
      .from('projects')
      .select('language, main_asin, product_summary, product_description')
      .eq('id', projectId)
      .single()
    
    // Map language code to full name
    const languageNames: Record<string, string> = {
      en: 'English', es: 'Spanish', de: 'German', fr: 'French',
      it: 'Italian', pt: 'Portuguese', ja: 'Japanese', zh: 'Chinese',
      ko: 'Korean', nl: 'Dutch', pl: 'Polish', sv: 'Swedish'
    }
    const languageName = languageNames[project?.language || 'en'] || 'English'
    console.log('[v0] Analysis language:', languageName)

    // Get all Amazon data for this project
    const { data: amazonDataList, error: fetchError } = await supabase
      .from('amazon_data')
      .select('*')
      .eq('project_id', projectId)

    const hasOwnText = Boolean(project?.product_summary || project?.product_description)

    if (fetchError || ((!amazonDataList || amazonDataList.length === 0) && !hasOwnText)) {
      return NextResponse.json({ error: 'No product data found for this project' }, { status: 404 })
    }

    // Prepare data for analysis
    const productData = (amazonDataList || []).map(item => ({
      asin: item.asin,
      title: item.product_title,
      description: item.product_description,
      features: item.bullet_points || [],
      price: item.price,
      rating: item.rating,
      isCompetitor: item.is_competitor,
    }))

    // G1: if the own product is not on Amazon (no scraped row for it), inject the
    // title/description the seller provided at creation time as the own product.
    const ownProductScraped = (amazonDataList || []).some(item => !item.is_competitor)
    if (!ownProductScraped && hasOwnText) {
      productData.unshift({
        asin: project?.main_asin || 'OWN_PRODUCT',
        title: project?.product_summary || null,
        description: project?.product_description || null,
        features: [],
        price: null,
        rating: null,
        isCompetitor: false,
      })
    }

    const allReviews = amazonDataList.flatMap(item => 
      (item.reviews || []).map((review: { title?: string; body?: string; text?: string; rating?: number }) => ({
        asin: item.asin,
        isCompetitor: item.is_competitor,
        title: review.title,
        body: review.body || review.text,
        rating: review.rating,
      }))
    )

    // Call AI for analysis using Vercel AI Gateway - analyze ALL reviews
    console.log('[v0] Analyzing', allReviews.length, 'reviews in', languageName)
    
    const prompt = ANALYSIS_PROMPT
      .replace('{PRODUCT_DATA}', JSON.stringify(productData, null, 2))
      .replace('{REVIEWS}', JSON.stringify(allReviews, null, 2))
      .replace('{REVIEW_COUNT}', allReviews.length.toString())
      .replace(/{LANGUAGE}/g, languageName)

    const { text } = await generateText({
      model: gateway('openai/gpt-4o'),
      system: 'You are an expert Amazon product analyst. Always respond with valid JSON only, no markdown formatting.',
      prompt,
      temperature: 0.7,
    })

    // Parse JSON from the response (handle potential markdown code blocks)
    let analysisResult
    try {
      const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim()
      analysisResult = JSON.parse(jsonStr)
    } catch {
      console.error('[v0] Failed to parse AI response:', text)
      return NextResponse.json({ error: 'Failed to parse analysis results' }, { status: 500 })
    }

    // Store insights in database
    const { data: insight, error: insertError } = await supabase
      .from('insights')
      .upsert({
        project_id: projectId,
        loves: analysisResult.loves || [],
        hates: analysisResult.hates || [],
        desires: analysisResult.desires || [],
        key_features: analysisResult.key_features || [],
        top_3_features: analysisResult.top_3_features || [],
        target_demographic: analysisResult.target_demographic || '',
        competitive_advantages: analysisResult.competitive_advantages || [],
        pain_points: analysisResult.pain_points_to_address || [],
        emotional_triggers: analysisResult.emotional_triggers || [],
        use_cases: analysisResult.use_cases || [],
        competitor_features: analysisResult.competitor_features || [],
        recommended_features: analysisResult.recommended_features || [],
        reviews_analyzed: allReviews.length,
        raw_analysis: analysisResult,
      }, { onConflict: 'project_id' })
      .select()
      .single()

    if (insertError) {
      console.error('[v0] Error saving insights:', insertError)
      return NextResponse.json({ error: 'Failed to save analysis' }, { status: 500 })
    }

    // Update project status
    await supabase
      .from('projects')
      .update({ status: 'analyzed' })
      .eq('id', projectId)

    return NextResponse.json({ 
      success: true, 
      insights: insight 
    })

  } catch (error) {
    console.error('[v0] Analysis error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
