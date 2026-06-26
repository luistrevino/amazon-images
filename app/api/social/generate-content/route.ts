import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fal } from '@fal-ai/client'
import { put } from '@vercel/blob'

export async function POST(request: NextRequest) {
  try {
    const { briefId } = await request.json()

    if (!briefId) {
      return NextResponse.json({ error: 'Brief ID required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get brief with format
    const { data: brief, error: briefError } = await supabase
      .from('content_briefs')
      .select(`
        *,
        social_projects!inner(id, user_id, platform, language),
        content_formats(*)
      `)
      .eq('id', briefId)
      .single()

    if (briefError || !brief) {
      return NextResponse.json({ error: 'Brief not found' }, { status: 404 })
    }

    // Verify ownership
    if (brief.social_projects.user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    // Get format details
    const format = brief.content_formats
    const creditCost = format?.credit_cost || 2
    const specs = format?.specifications || { type: 'single', slides: 1 }

    // Check user credits
    const { data: profile } = await supabase
      .from('profiles')
      .select('credits')
      .eq('id', user.id)
      .single()

    if (!profile || profile.credits < creditCost) {
      return NextResponse.json({ 
        error: 'Insufficient credits',
        required: creditCost,
        available: profile?.credits || 0
      }, { status: 402 })
    }

    // Determine number of images to generate
    const slideCount = specs.slides || 1
    const dimensions = specs.dimensions || '1080x1080'
    const [width, height] = dimensions.split('x').map(Number)

    // Generate images
    const imageUrls: string[] = []
    
    for (let i = 0; i < slideCount; i++) {
      let prompt = ''
      
      if (slideCount === 1) {
        // Single image
        prompt = `${brief.visual_direction || ''} ${brief.key_message || ''} ${brief.hook || ''}. 
        Professional social media content, high quality, engaging visual.`
      } else {
        // Carousel slide
        const slideBrief = brief.slide_briefs?.[i]
        if (slideBrief) {
          prompt = `${slideBrief.visual_direction || brief.visual_direction || ''} 
          Content: ${slideBrief.content}. 
          Part ${i + 1} of ${slideCount} in a carousel. Professional social media content.`
        } else {
          prompt = `Slide ${i + 1} of ${slideCount}. ${brief.visual_direction || ''} ${brief.key_message || ''}.
          Professional social media content, cohesive carousel design.`
        }
      }

      // Generate with Flux Pro
      const result = await fal.subscribe('fal-ai/flux-pro/v1.1', {
        input: {
          prompt: prompt.trim(),
          image_size: { width, height },
          num_images: 1,
        },
      }) as { data?: { images?: { url: string }[] }, images?: { url: string }[] }

      const generatedUrl = result.data?.images?.[0]?.url || result.images?.[0]?.url
      
      if (generatedUrl) {
        // Download and save to blob
        const imageResponse = await fetch(generatedUrl)
        const imageBlob = await imageResponse.blob()
        
        const blobResult = await put(
          `social/${brief.social_project_id}/${briefId}/slide-${i + 1}.png`,
          imageBlob,
          { access: 'private', contentType: 'image/png' }
        )
        
        imageUrls.push(blobResult.pathname)
      }
    }

    // Generate caption
    let caption = ''
    if (brief.copy_suggestions && brief.copy_suggestions.length > 0) {
      caption = brief.copy_suggestions[0]
    } else if (brief.key_message) {
      caption = brief.key_message
    }

    // Add CTA if present
    if (brief.call_to_action && caption) {
      caption += `\n\n${brief.call_to_action}`
    }

    // Save generated content
    const { data: generatedContent, error: contentError } = await supabase
      .from('generated_content')
      .insert({
        brief_id: briefId,
        social_project_id: brief.social_project_id,
        image_urls: imageUrls,
        caption,
        hashtags: [], // Could be generated later
        credits_used: creditCost,
        generation_model: 'fal-ai/flux-pro/v1.1',
        generation_params: { dimensions, slideCount },
      })
      .select()
      .single()

    if (contentError) {
      console.error('[v0] Error saving generated content:', contentError)
      return NextResponse.json({ error: 'Failed to save content' }, { status: 500 })
    }

    // Deduct credits
    await supabase
      .from('profiles')
      .update({ credits: profile.credits - creditCost })
      .eq('id', user.id)

    // Update brief status
    await supabase
      .from('content_briefs')
      .update({ status: 'completed' })
      .eq('id', briefId)

    return NextResponse.json({
      success: true,
      contentId: generatedContent.id,
      imageUrls,
      creditsUsed: creditCost,
      creditsRemaining: profile.credits - creditCost,
    })

  } catch (error) {
    console.error('[v0] Content generation error:', error)
    return NextResponse.json({ error: 'Failed to generate content' }, { status: 500 })
  }
}
