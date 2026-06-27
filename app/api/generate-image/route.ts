import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { put, get } from '@vercel/blob'
import { fal } from '@fal-ai/client'
import OpenAI from 'openai'
import { getImageRulesText } from '@/lib/image-prompt-rules'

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

// Preferred photo classifications per slot type (best → worst). The picker falls
// back to the primary photo, then any photo, when no match is found.
const SLOT_PHOTO_PREFERENCE: Record<string, string[]> = {
  main: ['product'],
  lifestyle: ['in_use', 'product'],
  infographic: ['product', 'primary_packaging'],
  size_scale: ['product', 'detail'],
  packaging: ['secondary_packaging', 'primary_packaging', 'display', 'contents'],
  detail: ['detail', 'product'],
}

interface PhotoRow {
  is_primary?: boolean | null
  ai_classification?: string | null
  [key: string]: unknown
}

function pickReferencePhoto<T extends PhotoRow>(slotType: string, photos: T[]): T {
  // The main image always prefers the user-chosen primary photo.
  if (slotType === 'main') {
    const primary = photos.find(p => p.is_primary)
    if (primary) return primary
  }

  const preferences = SLOT_PHOTO_PREFERENCE[slotType] || []
  for (const cls of preferences) {
    const match = photos.find(p => p.ai_classification === cls)
    if (match) return match
  }

  // Fallback: primary photo, then the first available.
  return photos.find(p => p.is_primary) || photos[0]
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

// Number of variants to generate for the main image (F1). Other slots get 1.
const MAIN_IMAGE_VARIANTS = 3

// Runs the configured model, with a fallback to Flux Schnell on failure.
async function runModel(
  configuredModel: string,
  productImageUrl: string | null,
  productImageBuffer: Buffer | null,
  fullPrompt: string,
): Promise<string | undefined> {
  try {
    switch (configuredModel) {
      case 'fal-ai/bria/product-shot':
        return productImageUrl
          ? await generateWithBriaProductShot(productImageUrl, fullPrompt)
          : await generateWithFluxSchnell(fullPrompt)
      case 'fal-ai/flux-pro/v1.1':
        return await generateWithFluxPro(productImageUrl, fullPrompt)
      case 'fal-ai/flux-pro/v1.1/ultra':
        return await generateWithFluxProUltra(productImageUrl, fullPrompt)
      case 'fal-ai/flux/schnell':
        return await generateWithFluxSchnell(fullPrompt)
      case 'fal-ai/ideogram/v3':
        return await generateWithIdeogram(fullPrompt)
      case 'fal-ai/recraft-v3':
        return await generateWithRecraft(fullPrompt)
      case 'openai/gpt-image-2':
        return await generateWithGptImage2(fullPrompt, productImageUrl, productImageBuffer)
      default:
        return productImageUrl
          ? await generateWithBriaProductShot(productImageUrl, fullPrompt)
          : await generateWithFluxSchnell(fullPrompt)
    }
  } catch (modelError) {
    console.error('[v0] Primary model failed:', configuredModel, modelError)
    try {
      console.log('[v0] Falling back to flux/schnell')
      return await generateWithFluxSchnell(fullPrompt)
    } catch (fallbackError) {
      console.error('[v0] Fallback also failed:', fallbackError)
      return undefined
    }
  }
}

// Downloads a generated image (URL or base64 data URL) and stores it in Vercel Blob.
async function storeGeneratedImage(
  generatedImageUrl: string,
  projectId: string,
  slotType: string,
  variantIndex: number,
): Promise<string> {
  let imageBuffer: ArrayBuffer
  if (generatedImageUrl.startsWith('data:')) {
    const base64Data = generatedImageUrl.split(',')[1]
    imageBuffer = Buffer.from(base64Data, 'base64')
  } else {
    const imageResponse = await fetch(generatedImageUrl)
    imageBuffer = await imageResponse.arrayBuffer()
  }

  const filename = `projects/${projectId}/generated/${slotType}-${variantIndex}-${Date.now()}.jpg`
  const blob = await put(filename, imageBuffer, {
    access: 'private',
    contentType: 'image/jpeg',
  })
  return blob.pathname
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
    
    const rulesSection = getImageRulesText(slot.slot_type)

    const fullPrompt = [
      slot.generation_prompt,
      briefSection,
      bestPracticesSection,
      guidelinesSection,
      rulesSection,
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

    // Get product photo if needed. The AI classifies photos (ai_classification)
    // and the user marks one as primary (is_primary), so we pick the best
    // reference per slot type instead of relying on a rigid manual view.
    if (slotConfig.useProductPhoto) {
      const { data: photos, error: photosError } = await supabase
        .from('product_photos')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true })

      if (photosError || !photos || photos.length === 0) {
        return NextResponse.json({
          error: 'No product photos found. Please upload product photos first.'
        }, { status: 400 })
      }

      const productPhoto = pickReferencePhoto(slot.slot_type, photos)
      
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

    // Generate image(s). The main image gets several variants so the seller can
    // choose (F1); other slots get a single image.
    console.log('[v0] === CALLING AI MODEL ===')
    console.log('[v0] Model:', configuredModel)
    console.log('[v0] Product Image URL available:', productImageUrl ? 'YES' : 'NO')
    console.log('[v0] Full prompt length:', fullPrompt.length)

    const variantCount = slot.slot_type === 'main' ? MAIN_IMAGE_VARIANTS : 1
    const pathnames: string[] = []

    for (let i = 0; i < variantCount; i++) {
      generatedImageUrl = await runModel(configuredModel, productImageUrl, productImageBuffer, fullPrompt)
      if (!generatedImageUrl) continue
      try {
        const pathname = await storeGeneratedImage(generatedImageUrl, projectId, slot.slot_type, i)
        pathnames.push(pathname)
      } catch (storeError) {
        console.error('[v0] Failed to store variant', i, storeError)
      }
    }

    if (pathnames.length === 0) {
      return NextResponse.json({ error: 'Failed to generate image' }, { status: 500 })
    }

    // The first variant is selected by default. generated_image_url stays the
    // canonical pathname used by download/preview; generated_variants holds all.
    const { error: updateError } = await supabase
      .from('image_slots')
      .update({
        generated_image_url: pathnames[0],
        generated_variants: pathnames,
        selected_variant: 0,
      })
      .eq('id', slotId)

    if (updateError) {
      console.error('[v0] Error updating slot:', updateError)
    }

    return NextResponse.json({
      success: true,
      imageUrl: pathnames[0],
      variants: pathnames,
      model: configuredModel,
    })

  } catch (error) {
    console.error('[v0] Generate image error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
