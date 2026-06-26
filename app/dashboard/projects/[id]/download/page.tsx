'use client'

import { useEffect, useState, Suspense } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Download, Loader2, Check, AlertCircle } from 'lucide-react'
import Link from 'next/link'
import type { ImageSlot, Profile } from '@/lib/types'

const SLOT_NAMES: Record<string, string> = {
  main: 'Main Image',
  lifestyle: 'Lifestyle',
  infographic: 'Infographic',
  size_scale: 'Size & Scale',
  packaging: 'Packaging',
  detail: 'Detail Shot',
  social_proof: 'Social Proof',
}

function DownloadPageContent() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const projectId = params.id as string
  const slotId = searchParams.get('slot')
  
  const [slots, setSlots] = useState<ImageSlot[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloaded, setDownloaded] = useState<Set<string>>(new Set())

  const supabase = createClient()

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    setLoading(true)
    
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push('/login')
      return
    }

    // Load profile
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileData) setProfile(profileData)

    // Load slots with generated images
    const { data: slotsData } = await supabase
      .from('image_slots')
      .select('*')
      .eq('project_id', projectId)
      .not('generated_image_url', 'is', null)
      .order('slot_number')

    if (slotsData) setSlots(slotsData)

    // Load already downloaded slots
    const { data: downloads } = await supabase
      .from('downloads')
      .select('slot_id')
      .eq('project_id', projectId)

    if (downloads) {
      setDownloaded(new Set(downloads.map(d => d.slot_id)))
    }

    setLoading(false)
  }

  async function downloadImage(slot: ImageSlot) {
    if ((profile?.credits || 0) < 1 && !downloaded.has(slot.id)) {
      router.push('/dashboard/credits')
      return
    }

    setDownloading(slot.id)

    try {
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          slotId: slot.id,
          projectId,
        }),
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${SLOT_NAMES[slot.slot_type].replace(/\s+/g, '-').toLowerCase()}.jpg`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)

        setDownloaded(prev => new Set([...prev, slot.id]))
        
        // Refresh profile to get updated credits
        const { data: profileData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', profile?.id)
          .single()

        if (profileData) setProfile(profileData)
      }
    } catch (error) {
      console.error('Download error:', error)
    }

    setDownloading(null)
  }

  async function downloadAll() {
    const undownloaded = slots.filter(s => !downloaded.has(s.id))
    const creditsNeeded = undownloaded.length

    if ((profile?.credits || 0) < creditsNeeded) {
      router.push('/dashboard/credits')
      return
    }

    for (const slot of undownloaded) {
      await downloadImage(slot)
    }
  }

  const creditsNeeded = slots.filter(s => !downloaded.has(s.id)).length

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/projects/${projectId}/generate`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Download Images</h1>
            <p className="text-muted-foreground">Download your generated images (1 credit per image)</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Your Credits</p>
            <p className="text-xl font-bold">{profile?.credits || 0}</p>
          </div>
          
          {creditsNeeded > 0 && (profile?.credits || 0) >= creditsNeeded && (
            <Button onClick={downloadAll}>
              <Download className="mr-2 h-4 w-4" />
              Download All ({creditsNeeded} credits)
            </Button>
          )}
        </div>
      </div>

      {(profile?.credits || 0) < creditsNeeded && creditsNeeded > 0 && (
        <Card className="border-warning bg-warning/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-warning" />
              <div>
                <p className="font-medium">Not enough credits</p>
                <p className="text-sm text-muted-foreground">
                  You need {creditsNeeded} credits to download all images. You have {profile?.credits || 0}.
                </p>
              </div>
              <Link href="/dashboard/credits" className="ml-auto">
                <Button>Buy Credits</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {slots.map(slot => (
          <Card key={slot.id} className="overflow-hidden">
            <div className="aspect-square relative bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/file?pathname=${encodeURIComponent(slot.generated_image_url!)}`}
                alt={SLOT_NAMES[slot.slot_type]}
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => {
                  console.log('[v0] Image load error for:', slot.generated_image_url)
                  e.currentTarget.style.display = 'none'
                }}
              />
              {downloaded.has(slot.id) && (
                <div className="absolute top-2 right-2 bg-green-500 text-white rounded-full p-1">
                  <Check className="h-4 w-4" />
                </div>
              )}
            </div>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{SLOT_NAMES[slot.slot_type]}</CardTitle>
              <CardDescription className="text-xs">
                {downloaded.has(slot.id) ? 'Downloaded - Re-download free' : '1 credit to download'}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Button 
                className="w-full"
                variant={downloaded.has(slot.id) ? 'outline' : 'default'}
                onClick={() => downloadImage(slot)}
                disabled={downloading === slot.id}
              >
                {downloading === slot.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                {downloaded.has(slot.id) ? 'Re-download' : 'Download'}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export default function DownloadPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    }>
      <DownloadPageContent />
    </Suspense>
  )
}
