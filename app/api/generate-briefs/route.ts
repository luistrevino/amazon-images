import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateText } from 'ai'
import { gateway } from '@ai-sdk/gateway'

const BRIEF_PROMPT = `You are an expert Amazon listing strategist. Based on the product insights and image rules provided, create a strategic brief for each image slot.

IMPORTANT: All briefs and prompts must be written in {LANGUAGE}.

Product Insights:
{INSIGHTS}

Image Rules:
{RULES}

Product Photos Available: {PHOTO_COUNT} reference photos uploaded by the seller

Create strategic briefs for each of the 7 image slots IN {LANGUAGE}. Each brief should:
1. Be specific to this product based on the insights
2. Address customer loves, hates, and desires identified in the analysis
3. Follow Amazon guidelines and best practices
4. Include specific visual elements to include
5. Suggest composition and styling

Respond with a JSON object containing briefs and prompts for each slot type:
{
  "main": {
    "brief": "Detailed strategic brief for the main image...",
    "prompt": "Specific image generation prompt including product details, styling, lighting, composition..."
  },
  "lifestyle": {
    "brief": "Detailed strategic brief for lifestyle image...",
    "prompt": "Specific image generation prompt..."
  },
  "infographic": {
    "brief": "Detailed strategic brief for infographic...",
    "prompt": "Specific image generation prompt..."
  },
  "size_scale": {
    "brief": "Detailed strategic brief for size/scale image...",
    "prompt": "Specific image generation prompt..."
  },
  "packaging": {
    "brief": "Detailed strategic brief for packaging image...",
    "prompt": "Specific image generation prompt..."
  },
  "detail": {
    "brief": "Detailed strategic brief for detail shot...",
    "prompt": "Specific image generation prompt..."
  },
  "social_proof": {
    "brief": "Detailed strategic brief for social proof image...",
    "prompt": "Specific image generation prompt..."
  }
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

    // Get image rules
    const { data: rules, error: rulesError } = await supabase
      .from('image_rules')
      .select('*')
      .eq('active', true)
      .order('slot_number')

    if (rulesError || !rules) {
      return NextResponse.json({ error: 'Failed to load image rules' }, { status: 500 })
    }

    // Get photo count
    const { count: photoCount } = await supabase
      .from('product_photos')
      .select('*', { count: 'exact', head: true })
      .eq('project_id', projectId)

    // Get project details including language
    const { data: project } = await supabase
      .from('projects')
      .select('product_name, language')
      .eq('id', projectId)
      .single()
    
    // Map language code to full name
    const languageNames: Record<string, string> = {
      en: 'English', es: 'Spanish', de: 'German', fr: 'French',
      it: 'Italian', pt: 'Portuguese', ja: 'Japanese', zh: 'Chinese',
      ko: 'Korean', nl: 'Dutch', pl: 'Polish', sv: 'Swedish'
    }
    const languageName = languageNames[project?.language || 'en'] || 'English'

    // Generate briefs with OpenAI
    const prompt = BRIEF_PROMPT
      .replace('{INSIGHTS}', JSON.stringify({
        ...insights,
        productName: project?.product_name,
      }, null, 2))
      .replace('{RULES}', JSON.stringify(rules.map(r => ({
        slotType: r.slot_type,
        displayName: r.display_name,
        description: r.description,
        amazonGuidelines: r.amazon_guidelines,
        bestPractices: r.best_practices,
        promptTemplate: r.prompt_template,
      })), null, 2))
      .replace('{PHOTO_COUNT}', String(photoCount || 0))
      .replace(/{LANGUAGE}/g, languageName)

    const { text } = await generateText({
      model: gateway('openai/gpt-4o'),
      system: 'You are an expert Amazon listing strategist. Always respond with valid JSON only, no markdown formatting.',
      prompt,
      temperature: 0.7,
    })

    // Parse JSON from the response
    let briefsResult
    try {
      const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim()
      briefsResult = JSON.parse(jsonStr)
    } catch {
      console.error('[v0] Failed to parse briefs response:', text)
      return NextResponse.json({ error: 'Failed to parse generated briefs' }, { status: 500 })
    }

    // Create image slots in database
    const slotsToInsert = rules.map(rule => ({
      project_id: projectId,
      slot_type: rule.slot_type,
      slot_number: rule.slot_number,
      brief: briefsResult[rule.slot_type]?.brief || '',
      generation_prompt: briefsResult[rule.slot_type]?.prompt || '',
      approved: false,
    }))

    // Delete existing slots first
    await supabase
      .from('image_slots')
      .delete()
      .eq('project_id', projectId)

    // Insert new slots
    const { error: insertError } = await supabase
      .from('image_slots')
      .insert(slotsToInsert)

    if (insertError) {
      console.error('[v0] Error inserting slots:', insertError)
      return NextResponse.json({ error: 'Failed to save briefs' }, { status: 500 })
    }

    // Update project status
    await supabase
      .from('projects')
      .update({ status: 'briefs_ready' })
      .eq('id', projectId)

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('[v0] Generate briefs error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
