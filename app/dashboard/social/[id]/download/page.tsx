'use client'

import { useState, useEffect, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Loader2, Download, Check, Image, Layers, Copy } from 'lucide-react'
import Link from 'next/link'
import type { SocialProject, ContentBrief, ContentFormat, GeneratedContent } from '@/lib/types'

export default function SocialDownloadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  
  const [project, setProject] = useState<SocialProject | null>(null)
  const [content, setContent] = useState<(GeneratedContent & { brief?: ContentBrief; format?: ContentFormat })[]>([])
  const [loading, setLoading] = useState(true)
  const [downloaded, setDownloaded] = useState<Set<string>>(new Set())
  const [copiedCaption, setCopiedCaption] = useState<string | null>(null)

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    const supabase = createClient()
    
    const [projectRes, contentRes, briefsRes, formatsRes] = await Promise.all([
      supabase.from('social_projects').select('*').eq('id', projectId).single(),
      supabase.from('generated_content').select('*').eq('social_project_id', projectId),
      supabase.from('content_briefs').select('*').eq('social_project_id', projectId),
      supabase.from('content_formats').select('*').eq('active', true),
    ])

    setProject(projectRes.data)

    // Join content with briefs and formats
    const briefs = briefsRes.data || []
    const formats = formatsRes.data || []
    
    const enrichedContent = (contentRes.data || []).map(c => ({
      ...c,
      brief: briefs.find(b => b.id === c.brief_id),
      format: formats.find(f => f.id === briefs.find(b => b.id === c.brief_id)?.format_id),
    }))

    setContent(enrichedContent)
    setLoading(false)
  }

  async function downloadImage(pathname: string, filename: string) {
    try {
      const response = await fetch(`/api/file?pathname=${encodeURIComponent(pathname)}`)
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download error:', error)
    }
  }

  async function downloadAll(contentItem: GeneratedContent & { brief?: ContentBrief }) {
    for (let i = 0; i < contentItem.image_urls.length; i++) {
      const url = contentItem.image_urls[i]
      const filename = `${contentItem.brief?.title || 'content'}-${i + 1}.png`.replace(/[^a-z0-9-]/gi, '-')
      await downloadImage(url, filename)
      await new Promise(resolve => setTimeout(resolve, 500))
    }
    setDownloaded(prev => new Set(prev).add(contentItem.id))
  }

  function copyCaption(caption: string, contentId: string) {
    navigator.clipboard.writeText(caption)
    setCopiedCaption(contentId)
    setTimeout(() => setCopiedCaption(null), 2000)
  }

  function getFormatIcon(format: ContentFormat | undefined) {
    if (!format) return <Image className="h-4 w-4" />
    if (format.specifications.type === 'carousel') return <Layers className="h-4 w-4" />
    return <Image className="h-4 w-4" />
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
        <Link href={`/dashboard/social/${projectId}`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{project?.name}</h1>
          <p className="text-muted-foreground">Download Content</p>
        </div>
      </div>

      {content.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <Image className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No content generated yet</h3>
            <p className="text-muted-foreground mb-4">
              Generate content from your briefs first.
            </p>
            <Link href={`/dashboard/social/${projectId}/briefs`}>
              <Button>Go to Briefs</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {content.map((item) => (
            <Card key={item.id} className={downloaded.has(item.id) ? 'border-green-200' : ''}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      {downloaded.has(item.id) && (
                        <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      )}
                      <CardTitle className="text-base">{item.brief?.title || 'Content'}</CardTitle>
                    </div>
                    <CardDescription className="mt-1">
                      {item.brief?.strategic_reason}
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="flex items-center gap-1">
                    {getFormatIcon(item.format)}
                    {item.format?.name || 'Single Post'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Images */}
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                  {item.image_urls.map((url, i) => (
                    <div key={i} className="space-y-2">
                      <div className="aspect-square relative bg-muted rounded-lg overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/file?pathname=${encodeURIComponent(url)}`}
                          alt={`Slide ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full"
                        onClick={() => downloadImage(url, `${item.brief?.title || 'image'}-${i + 1}.png`)}
                      >
                        <Download className="mr-2 h-3 w-3" />
                        Slide {i + 1}
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Caption */}
                {item.caption && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">Caption</p>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => copyCaption(item.caption!, item.id)}
                      >
                        {copiedCaption === item.id ? (
                          <>
                            <Check className="mr-2 h-3 w-3" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="mr-2 h-3 w-3" />
                            Copy
                          </>
                        )}
                      </Button>
                    </div>
                    <div className="p-3 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                      {item.caption}
                    </div>
                  </div>
                )}

                {/* Download All */}
                <div className="flex justify-end pt-2">
                  <Button onClick={() => downloadAll(item)}>
                    <Download className="mr-2 h-4 w-4" />
                    Download All ({item.image_urls.length} images)
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
