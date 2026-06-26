'use client'

import { useState, useEffect, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ArrowLeft, Loader2, Check, AlertCircle, Download, Image, Layers, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import type { SocialProject, ContentBrief, ContentFormat, GeneratedContent, Profile } from '@/lib/types'

export default function GeneratePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  
  const [project, setProject] = useState<SocialProject | null>(null)
  const [briefs, setBriefs] = useState<ContentBrief[]>([])
  const [formats, setFormats] = useState<ContentFormat[]>([])
  const [generatedContent, setGeneratedContent] = useState<Map<string, GeneratedContent>>(new Map())
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState<Map<string, string>>(new Map())
  const [currentIndex, setCurrentIndex] = useState(0)
  const [autoGenerating, setAutoGenerating] = useState(false)

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    const supabase = createClient()
    
    const [projectRes, briefsRes, formatsRes, contentRes, profileRes] = await Promise.all([
      supabase.from('social_projects').select('*').eq('id', projectId).single(),
      supabase.from('content_briefs').select('*').eq('social_project_id', projectId).eq('status', 'approved').order('sort_order'),
      supabase.from('content_formats').select('*').eq('active', true),
      supabase.from('generated_content').select('*').eq('social_project_id', projectId),
      supabase.from('profiles').select('*').limit(1).single(),
    ])

    setProject(projectRes.data)
    setBriefs(briefsRes.data || [])
    setFormats(formatsRes.data || [])
    setProfile(profileRes.data)

    // Map content to briefs
    const contentMap = new Map<string, GeneratedContent>()
    contentRes.data?.forEach(c => contentMap.set(c.brief_id, c))
    setGeneratedContent(contentMap)

    setLoading(false)

    // Auto-start generation if briefs exist and none generated yet
    if (briefsRes.data && briefsRes.data.length > 0 && (!contentRes.data || contentRes.data.length === 0)) {
      startAutoGeneration(briefsRes.data)
    }
  }

  async function startAutoGeneration(briefsList: ContentBrief[]) {
    setAutoGenerating(true)
    
    for (let i = 0; i < briefsList.length; i++) {
      const brief = briefsList[i]
      if (generatedContent.has(brief.id)) continue
      
      setCurrentIndex(i)
      await generateContent(brief.id)
      
      // Small delay between generations
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
    
    setAutoGenerating(false)
    
    // Update project status
    const supabase = createClient()
    await supabase
      .from('social_projects')
      .update({ status: 'completed' })
      .eq('id', projectId)
  }

  async function generateContent(briefId: string) {
    setGenerating(prev => new Set(prev).add(briefId))
    setErrors(prev => {
      const newErrors = new Map(prev)
      newErrors.delete(briefId)
      return newErrors
    })

    try {
      const response = await fetch('/api/social/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ briefId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Generation failed')
      }

      // Refresh data
      const supabase = createClient()
      const { data: content } = await supabase
        .from('generated_content')
        .select('*')
        .eq('brief_id', briefId)
        .single()

      if (content) {
        setGeneratedContent(prev => new Map(prev).set(briefId, content))
      }

      // Update profile credits
      setProfile(prev => prev ? { ...prev, credits: data.creditsRemaining } : null)

    } catch (error) {
      setErrors(prev => new Map(prev).set(briefId, (error as Error).message))
    } finally {
      setGenerating(prev => {
        const newSet = new Set(prev)
        newSet.delete(briefId)
        return newSet
      })
    }
  }

  function getFormatInfo(formatId: string | null): ContentFormat | undefined {
    return formats.find(f => f.id === formatId)
  }

  function getFormatIcon(format: ContentFormat | undefined) {
    if (!format) return <Image className="h-4 w-4" />
    const spec = format.specifications
    if (spec.type === 'carousel') return <Layers className="h-4 w-4" />
    return <Image className="h-4 w-4" />
  }

  const completedCount = generatedContent.size
  const totalCount = briefs.length
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0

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
        <Link href={`/dashboard/social/${projectId}/briefs`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{project?.name}</h1>
          <p className="text-muted-foreground">Content Generation</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted-foreground">Available Credits</p>
          <p className="text-xl font-bold">{profile?.credits || 0}</p>
        </div>
      </div>

      {/* Progress */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>
                {autoGenerating ? `Generating ${currentIndex + 1} of ${totalCount}...` : `${completedCount} of ${totalCount} completed`}
              </span>
              <span className="font-medium">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Content Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {briefs.map((brief, index) => {
          const format = getFormatInfo(brief.format_id)
          const content = generatedContent.get(brief.id)
          const isGenerating = generating.has(brief.id)
          const error = errors.get(brief.id)
          const isCurrent = autoGenerating && index === currentIndex

          return (
            <Card 
              key={brief.id} 
              className={`transition-all ${isCurrent ? 'ring-2 ring-primary' : ''} ${content ? 'border-green-200' : ''}`}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {content ? (
                        <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                          <Check className="h-4 w-4 text-white" />
                        </div>
                      ) : isGenerating ? (
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      ) : error ? (
                        <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
                          <AlertCircle className="h-4 w-4 text-white" />
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                          {index + 1}
                        </div>
                      )}
                      <CardTitle className="text-base">{brief.title}</CardTitle>
                    </div>
                    <CardDescription className="mt-1 line-clamp-1">
                      {brief.strategic_reason}
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="flex items-center gap-1 flex-shrink-0">
                    {getFormatIcon(format)}
                    {format?.credit_cost || 2}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {content ? (
                  <div className="space-y-3">
                    {/* Image preview */}
                    <div className="flex gap-2 overflow-x-auto pb-2">
                      {content.image_urls.map((url, i) => (
                        <div 
                          key={i} 
                          className="flex-shrink-0 w-20 h-20 bg-muted rounded overflow-hidden"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/file?pathname=${encodeURIComponent(url)}`}
                            alt={`Slide ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                    
                    {/* Caption preview */}
                    {content.caption && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {content.caption}
                      </p>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2">
                      <Link href={`/dashboard/social/${projectId}/content/${content.id}`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full">
                          View Details
                        </Button>
                      </Link>
                      <Button variant="outline" size="sm">
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ) : error ? (
                  <div className="space-y-3">
                    <p className="text-sm text-red-600">{error}</p>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => generateContent(brief.id)}
                      disabled={isGenerating}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Retry
                    </Button>
                  </div>
                ) : isGenerating ? (
                  <div className="flex items-center gap-3 py-4">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span className="text-sm text-muted-foreground">
                      Generating {format?.specifications?.slides || 1} image(s)...
                    </span>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => generateContent(brief.id)}
                      disabled={autoGenerating}
                    >
                      Generate Now
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Completion message */}
      {completedCount === totalCount && totalCount > 0 && (
        <Card className="bg-green-50 border-green-200">
          <CardContent className="pt-6 text-center">
            <Check className="h-12 w-12 mx-auto text-green-500 mb-4" />
            <h3 className="text-lg font-medium mb-2">All Content Generated!</h3>
            <p className="text-muted-foreground mb-4">
              You can now download your content or view individual pieces for details.
            </p>
            <Link href={`/dashboard/social/${projectId}/download`}>
              <Button>
                <Download className="mr-2 h-4 w-4" />
                Download All
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
