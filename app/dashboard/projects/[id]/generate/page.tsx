'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ArrowLeft, Sparkles, Loader2, Image as ImageIcon, Download, Lock, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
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

export default function GeneratePage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string
  
  const [slots, setSlots] = useState<ImageSlot[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [currentSlot, setCurrentSlot] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)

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

    // Load profile for credits
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileData) setProfile(profileData)

    // Load slots
    const { data: slotsData } = await supabase
      .from('image_slots')
      .select('*')
      .eq('project_id', projectId)
      .order('slot_number')

    if (slotsData) setSlots(slotsData)

    setLoading(false)
  }

  async function generateImages() {
    setGenerating(true)
    setProgress(0)

    const pendingSlots = slots.filter(s => s.approved && !s.generated_image_url)
    
    for (let i = 0; i < pendingSlots.length; i++) {
      const slot = pendingSlots[i]
      setCurrentSlot(slot.slot_type)
      
      try {
        const response = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            slotId: slot.id,
            projectId,
          }),
        })

        if (response.ok) {
          const { imageUrl } = await response.json()
          setSlots(prev => prev.map(s => 
            s.id === slot.id 
              ? { ...s, generated_image_url: imageUrl }
              : s
          ))
        }
      } catch (error) {
        console.error('Error generating image:', error)
      }

      setProgress(((i + 1) / pendingSlots.length) * 100)
    }

    setCurrentSlot(null)
    setGenerating(false)
    
    // Update project status
    await supabase
      .from('projects')
      .update({ status: 'images_ready' })
      .eq('id', projectId)
  }

  async function regenerateImage(slotId: string) {
    setGenerating(true)
    setCurrentSlot(slots.find(s => s.id === slotId)?.slot_type || null)

    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotId, projectId }),
      })

      if (response.ok) {
        const { imageUrl } = await response.json()
        setSlots(prev => prev.map(s => 
          s.id === slotId 
            ? { ...s, generated_image_url: imageUrl }
            : s
        ))
      }
    } catch (error) {
      console.error('Error regenerating image:', error)
    }

    setCurrentSlot(null)
    setGenerating(false)
  }

  const approvedSlots = slots.filter(s => s.approved)
  const generatedSlots = slots.filter(s => s.generated_image_url)
  const canGenerate = approvedSlots.length > 0 && generatedSlots.length < approvedSlots.length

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
          <Link href={`/dashboard/projects/${projectId}/briefs`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Generate Images</h1>
            <p className="text-muted-foreground">AI-generated professional images for your listing</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Your Credits</p>
            <p className="text-xl font-bold">{profile?.credits || 0}</p>
          </div>
          
          {canGenerate && (
            <Button onClick={generateImages} disabled={generating}>
              {generating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate All Images
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {generating && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Generating {currentSlot ? SLOT_NAMES[currentSlot] : '...'}</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {slots.map(slot => (
          <Card key={slot.id} className="overflow-hidden">
            <div className="aspect-square relative bg-muted">
              {slot.generated_image_url ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/file?pathname=${encodeURIComponent(slot.generated_image_url)}`}
                    alt={SLOT_NAMES[slot.slot_type]}
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                      console.log('[v0] Image load error for:', slot.generated_image_url)
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                </>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  {currentSlot === slot.slot_type ? (
                    <div className="text-center">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary mb-2" />
                      <p className="text-sm text-muted-foreground">Generating...</p>
                    </div>
                  ) : (
                    <div className="text-center">
                      <ImageIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        {slot.approved ? 'Ready to generate' : 'Pending approval'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{SLOT_NAMES[slot.slot_type]}</CardTitle>
                <Badge variant={slot.generated_image_url ? 'default' : 'secondary'}>
                  {slot.generated_image_url ? 'Generated' : (slot.approved ? 'Approved' : 'Pending')}
                </Badge>
              </div>
              <CardDescription className="text-xs line-clamp-2">
                {slot.brief}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {slot.generated_image_url ? (
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1"
                    onClick={() => regenerateImage(slot.id)}
                    disabled={generating}
                  >
                    <RefreshCw className="mr-2 h-3 w-3" />
                    Regenerate
                  </Button>
                  {(profile?.credits || 0) > 0 ? (
                    <Link href={`/dashboard/projects/${projectId}/download?slot=${slot.id}`} className="flex-1">
                      <Button size="sm" className="w-full">
                        <Download className="mr-2 h-3 w-3" />
                        Download
                      </Button>
                    </Link>
                  ) : (
                    <Link href="/dashboard/credits" className="flex-1">
                      <Button size="sm" variant="secondary" className="w-full">
                        <Lock className="mr-2 h-3 w-3" />
                        Buy Credits
                      </Button>
                    </Link>
                  )}
                </div>
              ) : slot.approved ? (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full"
                  onClick={() => regenerateImage(slot.id)}
                  disabled={generating}
                >
                  <Sparkles className="mr-2 h-3 w-3" />
                  Generate
                </Button>
              ) : (
                <Link href={`/dashboard/projects/${projectId}/briefs`}>
                  <Button variant="outline" size="sm" className="w-full">
                    Approve Brief First
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {generatedSlots.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{generatedSlots.length} of 7 images generated</p>
                <p className="text-sm text-muted-foreground">
                  Download images using credits (1 credit per image)
                </p>
              </div>
              {(profile?.credits || 0) < generatedSlots.length && (
                <Link href="/dashboard/credits">
                  <Button>
                    <Lock className="mr-2 h-4 w-4" />
                    Buy Credits to Download
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
