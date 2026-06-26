import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateText } from 'ai'

const ANALYSIS_PROMPT = `You are an expert social media strategist. Analyze the following brand information and accounts to create a comprehensive brand profile and content strategy.

IMPORTANT: All output must be in {LANGUAGE}.

Brand Questionnaire Responses:
{QUESTIONNAIRE}

Own Account (@{OWN_HANDLE}):
{OWN_ACCOUNT_DATA}

Competitor Accounts:
{COMPETITOR_DATA}

Based on this analysis, provide a JSON response with the following structure:

{
  "brand_profile": {
    "brand_voice": "Description of how the brand should sound - tone, personality, style",
    "key_differentiators": ["What makes this brand unique - 3-5 points"],
    "content_pillars": ["3-5 main themes/topics the brand should focus on"],
    "objection_handlers": [
      {"objection": "Customer doubt/concern", "handler": "How to address it in content"}
    ],
    "competitor_gaps": ["Topics/angles competitors miss that this brand can own"],
    "emotional_hooks": ["Emotions to tap into for engagement"],
    "proof_elements": ["Types of social proof to incorporate"],
    "recommended_formats": ["Best content formats for this brand"],
    "posting_strategy": "Recommended posting frequency and timing"
  },
  "account_insights": {
    "own_account": {
      "content_themes": ["Main themes in current content"],
      "tone_analysis": "Current brand voice analysis",
      "top_performing": ["What content works best"],
      "improvement_areas": ["What could be better"]
    },
    "competitor_analysis": [
      {
        "handle": "@competitor",
        "strengths": ["What they do well"],
        "weaknesses": ["What they miss"],
        "content_gaps": ["Opportunities they leave open"]
      }
    ]
  },
  "content_briefs": [
    {
      "title": "Content piece title",
      "format": "single|story|carousel_5|carousel_10",
      "strategic_reason": "Why this content piece - what gap does it fill, what insight does it address",
      "gap_addressed": "What competitor gap or customer need this addresses",
      "hook": "Opening hook to grab attention",
      "key_message": "Main point to communicate",
      "call_to_action": "What viewer should do",
      "visual_direction": "How it should look visually",
      "copy_suggestions": ["2-3 caption/text ideas"],
      "slide_briefs": [
        {"slide_number": 1, "content": "What goes on this slide", "visual_direction": "Visual style"}
      ]
    }
  ]
}

Create 5-8 strategic content briefs that:
1. Address specific competitor gaps
2. Leverage brand differentiators
3. Handle customer objections
4. Use emotional triggers identified
5. Incorporate proof elements
6. Cover different content formats

Each brief must have a clear strategic reason explaining WHY this content piece matters.`

export async function POST(request: NextRequest) {
  try {
    const { projectId } = await request.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Get project details
    const { data: project, error: projectError } = await supabase
      .from('social_projects')
      .select('*')
      .eq('id', projectId)
      .single()

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Get questionnaire
    const { data: questionnaire } = await supabase
      .from('brand_questionnaire')
      .select('*')
      .eq('social_project_id', projectId)
      .single()

    // Get accounts to analyze
    const { data: accounts } = await supabase
      .from('account_analysis')
      .select('*')
      .eq('social_project_id', projectId)

    if (!accounts || accounts.length === 0) {
      return NextResponse.json({ error: 'No accounts to analyze' }, { status: 400 })
    }

    const ownAccount = accounts.find(a => a.account_type === 'own')
    const competitors = accounts.filter(a => a.account_type === 'competitor')

    // Map language code to name
    const languageNames: Record<string, string> = {
      en: 'English', es: 'Spanish', de: 'German', fr: 'French',
      it: 'Italian', pt: 'Portuguese', ja: 'Japanese', zh: 'Chinese',
      ko: 'Korean', nl: 'Dutch', pl: 'Polish', sv: 'Swedish'
    }
    const languageName = languageNames[project.language] || 'English'

    // Build prompt
    const prompt = ANALYSIS_PROMPT
      .replace('{LANGUAGE}', languageName)
      .replace('{QUESTIONNAIRE}', JSON.stringify(questionnaire || {}, null, 2))
      .replace('{OWN_HANDLE}', ownAccount?.account_handle || 'unknown')
      .replace('{OWN_ACCOUNT_DATA}', JSON.stringify(ownAccount?.scraped_posts || [], null, 2))
      .replace('{COMPETITOR_DATA}', JSON.stringify(competitors.map(c => ({
        handle: c.account_handle,
        posts: c.scraped_posts || []
      })), null, 2))

    // Call AI
    const result = await generateText({
      model: 'anthropic/claude-sonnet-4',
      prompt,
      maxOutputTokens: 4000,
    })

    // Parse response
    let analysisResult
    try {
      const jsonMatch = result.text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        analysisResult = JSON.parse(jsonMatch[0])
      } else {
        throw new Error('No JSON found in response')
      }
    } catch (e) {
      console.error('[v0] Failed to parse analysis:', e)
      return NextResponse.json({ error: 'Failed to parse analysis results' }, { status: 500 })
    }

    // Save brand profile
    const { error: profileError } = await supabase
      .from('brand_profile')
      .upsert({
        social_project_id: projectId,
        brand_voice: analysisResult.brand_profile?.brand_voice,
        key_differentiators: analysisResult.brand_profile?.key_differentiators || [],
        content_pillars: analysisResult.brand_profile?.content_pillars || [],
        objection_handlers: analysisResult.brand_profile?.objection_handlers || [],
        competitor_gaps: analysisResult.brand_profile?.competitor_gaps || [],
        emotional_hooks: analysisResult.brand_profile?.emotional_hooks || [],
        proof_elements: analysisResult.brand_profile?.proof_elements || [],
        recommended_formats: analysisResult.brand_profile?.recommended_formats || [],
        posting_strategy: analysisResult.brand_profile?.posting_strategy,
      }, { onConflict: 'social_project_id' })

    if (profileError) {
      console.error('[v0] Error saving brand profile:', profileError)
    }

    // Update account analysis with insights
    if (analysisResult.account_insights?.own_account && ownAccount) {
      await supabase
        .from('account_analysis')
        .update({
          content_themes: analysisResult.account_insights.own_account.content_themes || [],
          tone_analysis: analysisResult.account_insights.own_account.tone_analysis,
          top_performing_content: analysisResult.account_insights.own_account.top_performing || [],
          content_gaps: analysisResult.account_insights.own_account.improvement_areas || [],
          analyzed_at: new Date().toISOString(),
        })
        .eq('id', ownAccount.id)
    }

    // Get content formats for brief creation
    const { data: formats } = await supabase
      .from('content_formats')
      .select('*')
      .eq('platform', project.platform)
      .eq('active', true)

    const formatMap: Record<string, string> = {}
    formats?.forEach(f => {
      const spec = f.specifications as { type?: string; slides?: number }
      if (spec.type === 'single') formatMap['single'] = f.id
      if (spec.type === 'story') formatMap['story'] = f.id
      if (spec.type === 'carousel' && spec.slides === 5) formatMap['carousel_5'] = f.id
      if (spec.type === 'carousel' && spec.slides === 10) formatMap['carousel_10'] = f.id
    })

    // Create content briefs
    const briefs = analysisResult.content_briefs || []
    for (let i = 0; i < briefs.length; i++) {
      const brief = briefs[i]
      const formatId = formatMap[brief.format] || formatMap['single'] || null

      await supabase
        .from('content_briefs')
        .insert({
          social_project_id: projectId,
          format_id: formatId,
          title: brief.title,
          strategic_reason: brief.strategic_reason,
          gap_addressed: brief.gap_addressed,
          hook: brief.hook,
          key_message: brief.key_message,
          call_to_action: brief.call_to_action,
          visual_direction: brief.visual_direction,
          copy_suggestions: brief.copy_suggestions || [],
          slide_briefs: brief.slide_briefs || [],
          status: 'draft',
          sort_order: i,
        })
    }

    // Update project status
    await supabase
      .from('social_projects')
      .update({ status: 'briefing' })
      .eq('id', projectId)

    return NextResponse.json({ 
      success: true,
      briefsCreated: briefs.length,
    })

  } catch (error) {
    console.error('[v0] Account analysis error:', error)
    return NextResponse.json({ error: 'Failed to analyze accounts' }, { status: 500 })
  }
}
