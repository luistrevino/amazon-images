import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { put, get } from '@vercel/blob'
import { fal } from '@fal-ai/client'
import OpenAI from 'openai'

fal.config({
  credentials: process.env.FAL_KEY,
})

interface GenerateRequest {
  slotId: string
  projectId: string
}

// Map slot types to whether they need product photo
const SLOT_CONFIG: Record<string, { useProductPhoto: boolean }> = {
  main: { useProductPhoto: true },
  lifestyle: { useProductPhoto: true },
  infographic: { useProductPhoto: true },
  size_scale: { useProductPhoto: true },
  packaging: { useProductPhoto: true },
  detail: { useProductPhoto: true },
  social_proof: { useProductPhoto: false }, // Graphics/text based, doesn't need product photo
}

// Model-specific generation functions
async function generateWithBriaProductShot(imageUrl: string, prompt: string) {
  console.log('[v0] Bria Product Shot - Image URL:', imageUrl)
  console.log('[v0] Bria Product Shot - Prompt (first 100 chars):', prompt.substring(0, 100))
  
  const result = await fal.subscribe('fal-ai/bria/product-shot', {
    input: {
      image_url: imageUrl,
      scene_description: prompt,
      optimize_description: true,
    },
  }) as { data?: { images?: { url: string }[] }, images?: { url: string }[] }
  
  const outputUrl = result.data?.images?.[0]?.url || result.images?.[0]?.url
  console.log('[v0] Bria Product Shot - Output URL:', outputUrl ? 'generated' : 'NONE')
  return outputUrl
}

async function generateWithFluxPro(imageUrl: string | null, prompt: string) {
  const input: Record<string, unknown> = {
    prompt: imageUrl 
      ? `Professional Amazon product listing image. ${prompt}. The product shown in the reference image must be preserved exactly as-is.`
      : `Professional Amazon listing image. ${prompt}`,
    image_size: 'square_hd',
    num_images: 1,
  }
  if (imageUrl) {
    input.image_url = imageUrl
  }
  
  const result = await fal.subscribe('fal-ai/flux-pro/v1.1', { input }) as { 
    data?: { images?: { url: string }[] }, 
    images?: { url: string }[] 
  }
  return result.data?.images?.[0]?.url || result.images?.[0]?.url
}

async function generateWithFluxProUltra(imageUrl: string | null, prompt: string) {
  const input: Record<string, unknown> = {
    prompt: imageUrl 
      ? `Professional Amazon product listing image. ${prompt}. The product shown in the reference image must be preserved exactly as-is.`
      : `Professional Amazon listing image. ${prompt}`,
    image_size: 'square_hd',
    num_images: 1,
  }
  if (imageUrl) {
    input.image_url = imageUrl
  }
  
  const result = await fal.subscribe('fal-ai/flux-pro/v1.1/ultra', { input }) as { 
    data?: { images?: { url: string }[] }, 
    images?: { url: string }[] 
  }
  return result.data?.images?.[0]?.url || result.images?.[0]?.url
}

async function generateWithFluxSchnell(prompt: string) {
  const result = await fal.subscribe('fal-ai/flux/schnell', {
    input: {
      prompt: `Professional Amazon product photography. ${prompt}`,
      image_size: 'square_hd',
      num_inference_steps: 4,
      num_images: 1,
    },
  }) as { data?: { images?: { url: string }[] }, images?: { url: string }[] }
  return result.data?.images?.[0]?.url || result.images?.[0]?.url
}

async function generateWithIdeogram(prompt: string) {
  const result = await fal.subscribe('fal-ai/ideogram/v3', {
    input: {
      prompt: `Amazon product infographic. ${prompt}. Clear readable text, professional layout, high contrast.`,
      aspect_ratio: '1:1',
      style: 'design',
    },
  }) as { data?: { images?: { url: string }[] }, images?: { url: string }[] }
  return result.data?.images?.[0]?.url || result.images?.[0]?.url
}

async function generateWithRecraft(prompt: string) {
  const result = await fal.subscribe('fal-ai/recraft-v3', {
    input: {
      prompt: `Amazon product graphic. ${prompt}. Professional design with clear typography.`,
      image_size: 'square_hd',
      style: 'digital_illustration',
    },
  }) as { data?: { images?: { url: string }[] }, images?: { url: string }[] }
  return result.data?.images?.[0]?.url || result.images?.[0]?.url
}

async function generateWithGptImage2(prompt: string, imageUrl?: string | null, imageBuffer?: Buffer | null) {
  console.log('[v0] GPT Image 2 - Prompt (first 200 chars):', prompt.substring(0, 200))
  console.log('[v0] GPT Image 2 - Reference Image URL:', imageUrl || 'NONE')
  console.log('[v0] GPT Image 2 - Image Buffer:', imageBuffer ? `${imageBuffer.length} bytes` : 'NONE')
  
  const openai = new OpenAI()
  
  const finalPrompt = `Professional Amazon product listing image. ${prompt}. High quality, commercial photography style.`
  console.log('[v0] GPT Image 2 - Final prompt length:', finalPrompt.length)
  
  try {
    if (imageBuffer) {
      // Use images.edit endpoint with image as File
      console.log('[v0] GPT Image 2 - Using images.edit with image buffer')
      
      // Convert buffer to File object for OpenAI API
      const imageFile = new File([imageBuffer], 'product.png', { type: 'image/png' })
      
      // @ts-expect-error - OpenAI SDK types may not be up to date with gpt-image-2
      const response = await openai.images.edit({
        model: 'gpt-image-2',
        image: [imageFile],
        prompt: `Create a professional Amazon product listing image. Preserve the exact product from the reference image, only change the background and scene composition. ${prompt}`,
        size: '1024x1024',
      })
      
      console.log('[v0] GPT Image 2 edit result:', response.data?.length, 'images')
      
      if (response.data && response.data.length > 0) {
        const firstImage = response.data[0]
        if (firstImage.b64_json) {
          console.log('[v0] GPT Image 2 - Returning base64 image from edit')
          return `data:image/png;base64,${firstImage.b64_json}`
        }
        if (firstImage.url) {
          console.log('[v0] GPT Image 2 - Returning URL from edit')
          return firstImage.url
        }
      }
    } else {
      // Use images.generate for text-only generation
      console.log('[v0] GPT Image 2 - Using images.generate (no image reference)')
      
      // @ts-expect-error - OpenAI SDK types may not be up to date with gpt-image-2
      const response = await openai.images.generate({
        model: 'gpt-image-2',
        prompt: finalPrompt,
        size: '1024x1024',
      })
      
      console.log('[v0] GPT Image 2 generate result:', response.data?.length, 'images')
      
      if (response.data && response.data.length > 0) {
        const firstImage = response.data[0]
        if (firstImage.b64_json) {
          console.log('[v0] GPT Image 2 - Returning base64 image from generate')
          return `data:image/png;base64,${firstImage.b64_json}`
        }
        if (firstImage.url) {
          console.log('[v0] GPT Image 2 - Returning URL from generate')
          return firstImage.url
        }
      }
    }
  } catch (error) {
    console.error('[v0] GPT Image 2 error:', error)
    throw error
  }
  
  console.log('[v0] GPT Image 2 - No images returned!')
  return undefined
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { slotId, projectId }: GenerateRequest = await request.json()

    if (!slotId || !projectId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Get slot details
    const { data: slot, error: slotError } = await supabase
      .from('image_slots')
      .select('*')
      .eq('id', slotId)
      .single()

    if (slotError || !slot) {
      return NextResponse.json({ error: 'Slot not found' }, { status: 404 })
    }

    // Check if slot has a generation prompt
    if (!slot.generation_prompt) {
      return NextResponse.json({ error: 'Slot has no generation prompt' }, { status: 400 })
    }

    // Get the image rule for this slot type to determine which model to use
    const { data: imageRule, error: ruleError } = await supabase
      .from('image_rules')
      .select('fal_model, best_practices, amazon_guidelines, slot_type, preferred_photo_view')
      .eq('slot_type', slot.slot_type)
      .eq('active', true)
      .single()

    console.log('[v0] Slot type:', slot.slot_type)
    console.log('[v0] Image rule found:', imageRule ? 'yes' : 'no')
    console.log('[v0] Rule error:', ruleError?.message || 'none')
    console.log('[v0] fal_model from DB:', imageRule?.fal_model)

    const configuredModel = imageRule?.fal_model || 'fal-ai/bria/product-shot'
    console.log('[v0] Using configuredModel:', configuredModel)
    
    // Build the complete prompt from strategic brief + best practices
    const briefSection = slot.brief ? `Strategic Brief: ${slot.brief}` : ''
    const bestPracticesSection = imageRule?.best_practices ? `Best Practices: ${imageRule.best_practices}` : ''
    const guidelinesSection = imageRule?.amazon_guidelines ? `Amazon Guidelines: ${imageRule.amazon_guidelines}` : ''
    
    const fullPrompt = [
      slot.generation_prompt,
      briefSection,
      bestPracticesSection,
      guidelinesSection,
    ].filter(Boolean).join('. ')
    
    

    const slotConfig = SLOT_CONFIG[slot.slot_type] || { useProductPhoto: true }
    let generatedImageUrl: string | undefined
    let productImageUrl: string | null = null
    let productImageBuffer: Buffer | null = null

    console.log('[v0] === IMAGE GENERATION REQUEST ===')
    console.log('[v0] Slot ID:', slotId)
    console.log('[v0] Slot Type:', slot.slot_type)
    console.log('[v0] Configured Model:', configuredModel)
    console.log('[v0] Use Product Photo:', slotConfig.useProductPhoto)
    console.log('[v0] Full Prompt (first 200 chars):', fullPrompt.substring(0, 200))

    // Get product photo if needed - use preferred view type from image rule
    if (slotConfig.useProductPhoto) {
      const preferredViewType = imageRule?.preferred_photo_view || 'front'
      
      // First try to find a photo with the preferred view type
      let { data: photos, error: photosError } = await supabase
        .from('product_photos')
        .select('*')
        .eq('project_id', projectId)
        .eq('view_type', preferredViewType)
        .order('created_at', { ascending: true })
        .limit(1)

      // If no photo with preferred view type, fall back to any available photo
      if (!photos || photos.length === 0) {
        const fallbackResult = await supabase
          .from('product_photos')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: true })
          .limit(1)
        
        photos = fallbackResult.data
        photosError = fallbackResult.error
      }

      if (photosError || !photos || photos.length === 0) {
        return NextResponse.json({ 
          error: 'No product photos found. Please upload product photos first.' 
        }, { status: 400 })
      }

      const productPhoto = photos[0]
      
      if (!productPhoto.blob_pathname) {
        return NextResponse.json({ 
          error: 'Product photo path not found.',
          code: 'PHOTO_NOT_FOUND'
        }, { status: 400 })
      }

      // Fetch the image from private blob storage and upload to fal storage
      try {
        const blobResult = await get(productPhoto.blob_pathname, { access: 'private' })
        if (!blobResult) {
          throw new Error('Blob not found')
        }
        
        const chunks: Uint8Array[] = []
        const reader = blobResult.stream.getReader()
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) chunks.push(value)
        }
        const imageBuffer = Buffer.concat(chunks)
        
        const falUrl = await fal.storage.upload(new Blob([imageBuffer], { type: blobResult.blob.contentType }))
        productImageUrl = falUrl
        productImageBuffer = imageBuffer
        
        console.log('[v0] Product Image uploaded to fal storage')
        console.log('[v0] Product Image URL:', productImageUrl)
        console.log('[v0] Image size:', imageBuffer.length, 'bytes')
        
        
      } catch (blobError) {
        console.error('[v0] Error fetching blob:', blobError)
        return NextResponse.json({ 
          error: 'Failed to load product photo. Please try re-uploading.',
          code: 'BLOB_ERROR'
        }, { status: 500 })
      }
    }

    // Generate image using the configured model with full prompt (brief + best practices)
    console.log('[v0] === CALLING AI MODEL ===')
    console.log('[v0] Model:', configuredModel)
    console.log('[v0] Product Image URL available:', productImageUrl ? 'YES' : 'NO')
    console.log('[v0] Full prompt length:', fullPrompt.length)
    
    try {
      switch (configuredModel) {
        case 'fal-ai/bria/product-shot':
          if (productImageUrl) {
            generatedImageUrl = await generateWithBriaProductShot(productImageUrl, fullPrompt)
          } else {
            generatedImageUrl = await generateWithFluxSchnell(fullPrompt)
          }
          break
          
        case 'fal-ai/flux-pro/v1.1':
          generatedImageUrl = await generateWithFluxPro(productImageUrl, fullPrompt)
          break
          
        case 'fal-ai/flux-pro/v1.1/ultra':
          generatedImageUrl = await generateWithFluxProUltra(productImageUrl, fullPrompt)
          break
          
        case 'fal-ai/flux/schnell':
          generatedImageUrl = await generateWithFluxSchnell(fullPrompt)
          break
          
        case 'fal-ai/ideogram/v3':
          generatedImageUrl = await generateWithIdeogram(fullPrompt)
          break
          
        case 'fal-ai/recraft-v3':
          generatedImageUrl = await generateWithRecraft(fullPrompt)
          break
        
        case 'openai/gpt-image-2':
          generatedImageUrl = await generateWithGptImage2(fullPrompt, productImageUrl, productImageBuffer)
          break
          
        default:
          // Default fallback to Bria or Flux
          if (productImageUrl) {
            generatedImageUrl = await generateWithBriaProductShot(productImageUrl, fullPrompt)
          } else {
            generatedImageUrl = await generateWithFluxSchnell(fullPrompt)
          }
      }
      
      
    } catch (modelError) {
      console.error('[v0] Primary model failed:', configuredModel, modelError)
      console.error('[v0] Error details:', JSON.stringify(modelError, Object.getOwnPropertyNames(modelError)))
      
      // Fallback to flux schnell
      try {
        console.log('[v0] Falling back to flux/schnell')
        generatedImageUrl = await generateWithFluxSchnell(fullPrompt)
      } catch (fallbackError) {
        console.error('[v0] Fallback also failed:', fallbackError)
      }
    }

    if (!generatedImageUrl) {
      return NextResponse.json({ error: 'Failed to generate image' }, { status: 500 })
    }

    // Download the generated image (handle both URLs and base64 data URLs)
    let imageBuffer: ArrayBuffer
    if (generatedImageUrl.startsWith('data:')) {
      // Handle base64 data URL (from GPT Image 2)
      const base64Data = generatedImageUrl.split(',')[1]
      imageBuffer = Buffer.from(base64Data, 'base64')
    } else {
      // Handle regular URL
      const imageResponse = await fetch(generatedImageUrl)
      imageBuffer = await imageResponse.arrayBuffer()
    }

    // Upload to Vercel Blob
    const filename = `projects/${projectId}/generated/${slot.slot_type}-${Date.now()}.jpg`
    const blob = await put(filename, imageBuffer, {
      access: 'private',
      contentType: 'image/jpeg',
    })

    // Update slot with generated image
    const { error: updateError } = await supabase
      .from('image_slots')
      .update({ 
        generated_image_url: blob.pathname,
      })
      .eq('id', slotId)

    if (updateError) {
      console.error('[v0] Error updating slot:', updateError)
    }

    return NextResponse.json({ 
      success: true, 
      imageUrl: blob.pathname,
      model: configuredModel,
    })

  } catch (error) {
    console.error('[v0] Generate image error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
