import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateText } from 'ai'
import { gateway } from '@ai-sdk/gateway'
import { getAllImageRulesText } from '@/lib/image-prompt-rules'

const MAX_IMAGES = 9 // mobile listings show ~7; allow a little headroom

const BRIEF_PROMPT = `You are an expert Amazon listing strategist acting as a pre-loaded consultant. Based on the product, the customer insights, the confirmed features and the catalog of possible image types, decide WHICH images this specific product needs and HOW MANY.

IMPORTANT: All briefs, prompts and justifications must be written in {LANGUAGE}.

Product:
{PRODUCT}

Customer & competitor insights:
{INSIGHTS}

Features the seller confirmed they want to highlight (if any):
{CONFIRMED_FEATURES}

Reference photos available (AI classification of what the seller uploaded):
{PHOTOS}

Catalog of possible image types (you do NOT have to use all of them):
{RULES_CATALOG}

Image rules you MUST respect when writing every brief and prompt:
{IMAGE_RULES}

Your task:
- Choose between 5 and {MAX_IMAGES} images total. Do NOT force a fixed set — pick the types that make sense for THIS product and emphasize what the insights say matters (e.g. more "in use" or "detail" or "packaging" if that is what drives this category).
- ALWAYS include exactly one "main" image (the primary search-results image).
- Only propose a "packaging" image if there is a packaging reference photo OR it clearly helps; if the packaging is generic/unbranded, prefer not to feature it.
- For each image, write a strategic brief, a concrete image-generation prompt, and a short "justification" (one or two sentences, conversational) explaining why this image helps THIS product. The justification is shown to the seller to build trust.

Respond with ONLY a valid JSON object (no markdown) in this shape:
{
  "summary": "A short, conversational paragraph (in {LANGUAGE}) explaining the overall set of images you recommend and why, for this product.",
  "images": [
    {
      "slot_type": "main | lifestyle | infographic | size_scale | packaging | detail | social_proof | contents",
      "brief": "Detailed strategic brief specific to this product...",
      "prompt": "Concrete image generation prompt (composition, lighting, what to show, any on-package text)...",
      "justification": "Why this image helps this product (conversational, in {LANGUAGE})...",
      "recommended": true
    }
  ]
}`

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { projectId } = await request.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID required' }, { status: 400 })
    }

    // Get insights
    const { data: insights, error: insightsError } = await supabase
      .from('insights')
      .select('*')
      .eq('project_id', projectId)
      .single()

    if (insightsError || !insights) {
      return NextResponse.json({ error: 'No insights found. Please run analysis first.' }, { status: 404 })
    }

    // Get image rules (catalog of possible types)
    const { data: rules, error: rulesError } = await supabase
      .from('image_rules')
      .select('*')
      .eq('active', true)
      .order('slot_number')

    if (rulesError || !rules) {
      return NextResponse.json({ error: 'Failed to load image rules' }, { status: 500 })
    }

    // Get photo classifications so the AI knows what references exist
    const { data: photos } = await supabase
      .from('product_photos')
      .select('ai_classification, ai_note, is_primary, user_note')
      .eq('project_id', projectId)

    // Get project details
    const { data: project } = await supabase
      .from('projects')
      .select('name, language, main_asin, product_summary, product_description, pack_quantity')
      .eq('id', projectId)
      .single()

    const languageNames: Record<string, string> = {
      en: 'English', es: 'Spanish', de: 'German', fr: 'French',
      it: 'Italian', pt: 'Portuguese', ja: 'Japanese', zh: 'Chinese',
      ko: 'Korean', nl: 'Dutch', pl: 'Polish', sv: 'Swedish'
    }
    const languageName = languageNames[project?.language || 'en'] || 'English'

    const productInfo = {
      name: project?.name,
      asin: project?.main_asin,
      summary: project?.product_summary,
      description: project?.product_description,
      packQuantity: project?.pack_quantity,
    }

    const confirmedFeatures = (insights as { confirmed_features?: unknown[] }).confirmed_features || []

    const prompt = BRIEF_PROMPT
      .replace('{PRODUCT}', JSON.stringify(productInfo, null, 2))
      .replace('{INSIGHTS}', JSON.stringify({
        loves: insights.loves,
        hates: insights.hates,
        desires: insights.desires,
        top_3_features: insights.top_3_features,
        key_features: insights.key_features,
        competitor_features: (insights as { competitor_features?: unknown[] }).competitor_features,
        recommended_features: (insights as { recommended_features?: unknown[] }).recommended_features,
        target_demographic: insights.target_demographic,
        use_cases: insights.use_cases,
      }, null, 2))
      .replace('{CONFIRMED_FEATURES}', JSON.stringify(confirmedFeatures, null, 2))
      .replace('{PHOTOS}', JSON.stringify(photos || [], null, 2))
      .replace('{RULES_CATALOG}', JSON.stringify(rules.map(r => ({
        slotType: r.slot_type,
        displayName: r.display_name,
        description: r.description,
        amazonGuidelines: r.amazon_guidelines,
      })), null, 2))
      .replace('{IMAGE_RULES}', getAllImageRulesText())
      .replace(/{MAX_IMAGES}/g, String(MAX_IMAGES))
      .replace(/{LANGUAGE}/g, languageName)

    const { text } = await generateText({
      model: gateway('openai/gpt-4o'),
      system: 'You are an expert Amazon listing strategist. Always respond with valid JSON only, no markdown formatting.',
      prompt,
      temperature: 0.7,
    })

    let briefsResult: { summary?: string; images?: BriefImage[] }
    try {
      const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim()
      briefsResult = JSON.parse(jsonStr)
    } catch {
      console.error('[v0] Failed to parse briefs response:', text)
      return NextResponse.json({ error: 'Failed to parse generated briefs' }, { status: 500 })
    }

    const images = (briefsResult.images || []).slice(0, MAX_IMAGES)
    if (images.length === 0) {
      return NextResponse.json({ error: 'No images were proposed' }, { status: 500 })
    }

    // Build slots dynamically, numbering 1..N. Guarantee a "main" image exists.
    const hasMain = images.some(img => img.slot_type === 'main')
    const orderedImages = hasMain
      ? images
      : [{ slot_type: 'main', brief: '', prompt: '', justification: '', recommended: true } as BriefImage, ...images].slice(0, MAX_IMAGES)

    const slotsToInsert = orderedImages.map((img, index) => ({
      project_id: projectId,
      slot_type: img.slot_type,
      slot_number: index + 1,
      brief: img.brief || '',
      generation_prompt: img.prompt || '',
      justification: img.justification || '',
      recommended: img.recommended !== false,
      include_in_generation: true,
      approved: false,
    }))

    // Replace existing slots
    await supabase.from('image_slots').delete().eq('project_id', projectId)

    const { error: insertError } = await supabase.from('image_slots').insert(slotsToInsert)

    if (insertError) {
      console.error('[v0] Error inserting slots:', insertError)
      return NextResponse.json({ error: 'Failed to save briefs' }, { status: 500 })
    }

    // Persist the overall recommendation summary on the project for display (D5).
    await supabase
      .from('projects')
      .update({ status: 'briefs_ready', brief_summary: briefsResult.summary || null })
      .eq('id', projectId)

    return NextResponse.json({ success: true, summary: briefsResult.summary || '', count: slotsToInsert.length })

  } catch (error) {
    console.error('[v0] Generate briefs error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

interface BriefImage {
  slot_type: string
  brief: string
  prompt: string
  justification: string
  recommended: boolean
}
