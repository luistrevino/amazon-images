'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { ArrowLeft, ArrowRight, Loader2, Lightbulb, Target, Sparkles, Image, Layers } from 'lucide-react'
import Link from 'next/link'
import type { SocialProject, ContentBrief, ContentFormat, BrandProfile } from '@/lib/types'

export default function BriefsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const router = useRouter()
  
  const [project, setProject] = useState<SocialProject | null>(null)
  const [briefs, setBriefs] = useState<ContentBrief[]>([])
  const [formats, setFormats] = useState<ContentFormat[]>([])
  const [brandProfile, setBrandProfile] = useState<BrandProfile | null>(null)
  const [selectedBriefs, setSelectedBriefs] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    const supabase = createClient()
    
    const [projectRes, briefsRes, formatsRes, profileRes] = await Promise.all([
      supabase.from('social_projects').select('*').eq('id', projectId).single(),
      supabase.from('content_briefs').select('*').eq('social_project_id', projectId).order('sort_order'),
      supabase.from('content_formats').select('*').eq('active', true),
      supabase.from('brand_profile').select('*').eq('social_project_id', projectId).single(),
    ])

    setProject(projectRes.data)
    setBriefs(briefsRes.data || [])
    setFormats(formatsRes.data || [])
    setBrandProfile(profileRes.data)
    
    // Select all by default
    if (briefsRes.data) {
      setSelectedBriefs(new Set(briefsRes.data.map(b => b.id)))
    }

    setLoading(false)
  }

  function getFormatInfo(formatId: string | null): ContentFormat | undefined {
    return formats.find(f => f.id === formatId)
  }

  function getFormatIcon(format: ContentFormat | undefined) {
    if (!format) return <Image className="h-4 w-4" />
    const spec = format.specifications
    if (spec.type === 'carousel') return <Layers className="h-4 w-4" />
    if (spec.type === 'story') return <Image className="h-4 w-4" />
    return <Image className="h-4 w-4" />
  }

  function toggleBrief(briefId: string) {
    const newSelected = new Set(selectedBriefs)
    if (newSelected.has(briefId)) {
      newSelected.delete(briefId)
    } else {
      newSelected.add(briefId)
    }
    setSelectedBriefs(newSelected)
  }

  function selectAll() {
    setSelectedBriefs(new Set(briefs.map(b => b.id)))
  }

  function selectNone() {
    setSelectedBriefs(new Set())
  }

  // Calculate total credits
  const selectedBriefsList = briefs.filter(b => selectedBriefs.has(b.id))
  const totalCredits = selectedBriefsList.reduce((sum, brief) => {
    const format = getFormatInfo(brief.format_id)
    return sum + (format?.credit_cost || 2)
  }, 0)

  async function handleGenerate() {
    if (selectedBriefs.size === 0) return

    setGenerating(true)

    // Update selected briefs to 'approved' status
    const supabase = createClient()
    for (const briefId of selectedBriefs) {
      await supabase
        .from('content_briefs')
        .update({ status: 'approved' })
        .eq('id', briefId)
    }

    // Navigate to generate page
    router.push(`/dashboard/social/${projectId}/generate`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/dashboard/social/${projectId}/accounts`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{project?.name}</h1>
          <p className="text-muted-foreground">Content Briefs</p>
        </div>
      </div>

      {/* Brand Profile Summary */}
      {brandProfile && (
        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Target className="h-4 w-4" />
              Brand Strategy Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {brandProfile.brand_voice && (
              <div>
                <p className="text-sm font-medium">Brand Voice</p>
                <p className="text-sm text-muted-foreground">{brandProfile.brand_voice}</p>
              </div>
            )}
            {brandProfile.content_pillars && brandProfile.content_pillars.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-1">Content Pillars</p>
                <div className="flex flex-wrap gap-1">
                  {brandProfile.content_pillars.map((pillar, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">{pillar}</Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Selection Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <p className="text-sm text-muted-foreground">
            {selectedBriefs.size} of {briefs.length} selected
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={selectAll}>Select All</Button>
            <Button variant="ghost" size="sm" onClick={selectNone}>Clear</Button>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Estimated Credits</p>
            <p className="text-lg font-bold">{totalCredits}</p>
          </div>
          <Button onClick={handleGenerate} disabled={selectedBriefs.size === 0 || generating}>
            {generating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Selected ({selectedBriefs.size})
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Briefs List */}
      {briefs.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <Lightbulb className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No briefs yet</h3>
            <p className="text-muted-foreground">
              Complete the questionnaire and account analysis to generate briefs.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {briefs.map((brief) => {
            const format = getFormatInfo(brief.format_id)
            const isSelected = selectedBriefs.has(brief.id)

            return (
              <Card 
                key={brief.id} 
                className={`cursor-pointer transition-all ${isSelected ? 'border-primary ring-1 ring-primary' : 'hover:border-primary/50'}`}
                onClick={() => toggleBrief(brief.id)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <Checkbox 
                      checked={isSelected} 
                      onCheckedChange={() => toggleBrief(brief.id)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{brief.title}</CardTitle>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="flex items-center gap-1">
                            {getFormatIcon(format)}
                            {format?.name || 'Single Post'}
                          </Badge>
                          <Badge variant="secondary">
                            {format?.credit_cost || 2} credits
                          </Badge>
                        </div>
                      </div>
                      <CardDescription className="mt-1">
                        {brief.strategic_reason}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid gap-4 sm:grid-cols-2 text-sm">
                    {brief.gap_addressed && (
                      <div>
                        <p className="font-medium text-xs text-muted-foreground mb-1">Gap Addressed</p>
                        <p>{brief.gap_addressed}</p>
                      </div>
                    )}
                    {brief.hook && (
                      <div>
                        <p className="font-medium text-xs text-muted-foreground mb-1">Hook</p>
                        <p>{brief.hook}</p>
                      </div>
                    )}
                    {brief.key_message && (
                      <div>
                        <p className="font-medium text-xs text-muted-foreground mb-1">Key Message</p>
                        <p>{brief.key_message}</p>
                      </div>
                    )}
                    {brief.visual_direction && (
                      <div>
                        <p className="font-medium text-xs text-muted-foreground mb-1">Visual Direction</p>
                        <p>{brief.visual_direction}</p>
                      </div>
                    )}
                  </div>
                  
                  {/* Carousel slides preview */}
                  {brief.slide_briefs && brief.slide_briefs.length > 0 && (
                    <div className="mt-4 pt-4 border-t">
                      <p className="font-medium text-xs text-muted-foreground mb-2">
                        Carousel Slides ({brief.slide_briefs.length})
                      </p>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {brief.slide_briefs.map((slide, i) => (
                          <div 
                            key={i}
                            className="flex-shrink-0 w-32 p-2 bg-muted rounded text-xs"
                          >
                            <p className="font-medium mb-1">Slide {slide.slide_number}</p>
                            <p className="text-muted-foreground line-clamp-2">{slide.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Bottom Actions */}
      <div className="flex justify-between pt-4">
        <Link href={`/dashboard/social/${projectId}/accounts`}>
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </Link>

        <Button onClick={handleGenerate} disabled={selectedBriefs.size === 0 || generating} size="lg">
          {generating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              Generate {selectedBriefs.size} Content Pieces
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
