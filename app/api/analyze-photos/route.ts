import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { get } from '@vercel/blob'
import { generateText } from 'ai'
import { gateway } from '@ai-sdk/gateway'

interface AnalyzePhotosRequest {
  projectId: string
}

const ALLOWED_CLASSIFICATIONS = [
  'product',
  'primary_packaging',
  'secondary_packaging',
  'tertiary_packaging',
  'display',
  'in_use',
  'detail',
  'contents',
  'other',
]

const CLASSIFY_PROMPT = `You are an expert e-commerce product photographer. Look at this product photo and classify it.

Respond with ONLY a valid JSON object (no markdown) in this exact shape:
{
  "classification": one of ${JSON.stringify(ALLOWED_CLASSIFICATIONS)},
  "note": "one short sentence describing what the photo shows and how it could be used for a listing image"
}

Classification meaning:
- "product": the bare product itself (no packaging).
- "primary_packaging": the immediate packaging/wrapper around a single unit.
- "secondary_packaging": the box/bag that groups units (e.g. a retail box).
- "tertiary_packaging": outer shipping/bulk packaging.
- "display": a retail display / multipack arrangement.
- "in_use": the product being used or in a real-life context.
- "detail": a close-up / zoom of a texture, material, or specific feature.
- "contents": what is included (accessories, multiple pieces).
- "other": none of the above.`

async function fetchPhotoBuffer(pathname: string): Promise<Buffer | null> {
  try {
    const blobResult = await get(pathname, { access: 'private' })
    if (!blobResult) return null
    const chunks: Uint8Array[] = []
    const reader = blobResult.stream.getReader()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) chunks.push(value)
    }
    return Buffer.concat(chunks)
  } catch (e) {
    console.error('[v0] analyze-photos: failed to fetch blob', pathname, e)
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { projectId }: AnalyzePhotosRequest = await request.json()
    if (!projectId) {
      return NextResponse.json({ error: 'Project ID required' }, { status: 400 })
    }

    const { data: photos, error: photosError } = await supabase
      .from('product_photos')
      .select('id, blob_pathname, user_note')
      .eq('project_id', projectId)

    if (photosError) {
      return NextResponse.json({ error: 'Failed to load photos' }, { status: 500 })
    }
    if (!photos || photos.length === 0) {
      return NextResponse.json({ success: true, analyzed: 0 })
    }

    const results = await Promise.all(photos.map(async (photo) => {
      const buffer = await fetchPhotoBuffer(photo.blob_pathname)
      if (!buffer) return { id: photo.id, ok: false }

      try {
        const userNoteHint = photo.user_note
          ? `\n\nThe seller added this note about the photo: "${photo.user_note}". Take it into account.`
          : ''

        const { text } = await generateText({
          model: gateway('openai/gpt-4o'),
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: CLASSIFY_PROMPT + userNoteHint },
                { type: 'image', image: buffer },
              ],
            },
          ],
          temperature: 0.2,
        })

        const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim()
        const parsed = JSON.parse(jsonStr) as { classification?: string; note?: string }
        const classification = ALLOWED_CLASSIFICATIONS.includes(parsed.classification || '')
          ? parsed.classification!
          : 'other'

        await supabase
          .from('product_photos')
          .update({ ai_classification: classification, ai_note: parsed.note || null })
          .eq('id', photo.id)

        return { id: photo.id, ok: true, classification }
      } catch (e) {
        console.error('[v0] analyze-photos: classify failed for', photo.id, e)
        return { id: photo.id, ok: false }
      }
    }))

    const analyzed = results.filter(r => r.ok).length
    return NextResponse.json({ success: true, analyzed, total: photos.length })

  } catch (error) {
    console.error('[v0] analyze-photos error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
