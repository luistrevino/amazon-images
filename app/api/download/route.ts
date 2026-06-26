import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { get } from '@vercel/blob'

interface DownloadRequest {
  slotId: string
  projectId: string
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { slotId, projectId }: DownloadRequest = await request.json()

    if (!slotId || !projectId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Get slot details
    const { data: slot, error: slotError } = await supabase
      .from('image_slots')
      .select('*')
      .eq('id', slotId)
      .single()

    if (slotError || !slot || !slot.generated_image_url) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 })
    }

    // Check if already downloaded (free re-download)
    const { data: existingDownload } = await supabase
      .from('downloads')
      .select('id')
      .eq('slot_id', slotId)
      .eq('user_id', user.id)
      .single()

    if (!existingDownload) {
      // Check credits
      const { data: profile } = await supabase
        .from('profiles')
        .select('credits')
        .eq('id', user.id)
        .single()

      if (!profile || profile.credits < 1) {
        return NextResponse.json({ error: 'Insufficient credits' }, { status: 402 })
      }

      // Deduct credit
      await supabase
        .from('profiles')
        .update({ credits: profile.credits - 1 })
        .eq('id', user.id)

      // Record download
      await supabase
        .from('downloads')
        .insert({
          user_id: user.id,
          project_id: projectId,
          slot_id: slotId,
        })
    }

    // Fetch the image from blob storage
    const result = await get(slot.generated_image_url, {
      access: 'private',
    })

    if (!result) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    // Stream the file
    return new NextResponse(result.stream, {
      headers: {
        'Content-Type': result.blob.contentType,
        'Content-Disposition': `attachment; filename="${slot.slot_type}-image.jpg"`,
      },
    })

  } catch (error) {
    console.error('[v0] Download error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
