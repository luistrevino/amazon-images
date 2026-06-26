'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Plus, Instagram, Loader2 } from 'lucide-react'
import Link from 'next/link'
import type { SocialProject } from '@/lib/types'
import { SOCIAL_PROJECT_STATUS_LABELS, SOCIAL_PLATFORMS } from '@/lib/types'

export default function SocialProjectsPage() {
  const [projects, setProjects] = useState<SocialProject[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadProjects()
  }, [])

  async function loadProjects() {
    const supabase = createClient()
    const { data } = await supabase
      .from('social_projects')
      .select('*')
      .order('created_at', { ascending: false })
    
    setProjects(data || [])
    setLoading(false)
  }

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'instagram':
        return <Instagram className="h-5 w-5" />
      default:
        return <Instagram className="h-5 w-5" />
    }
  }

  const getStatusColor = (status: SocialProject['status']) => {
    switch (status) {
      case 'questionnaire':
        return 'bg-yellow-100 text-yellow-800'
      case 'analyzing':
        return 'bg-blue-100 text-blue-800'
      case 'briefing':
        return 'bg-purple-100 text-purple-800'
      case 'generating':
        return 'bg-orange-100 text-orange-800'
      case 'completed':
        return 'bg-green-100 text-green-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Social Content</h1>
          <p className="text-muted-foreground">
            Create strategic content for your social media accounts
          </p>
        </div>
        <Link href="/dashboard/social/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Project
          </Button>
        </Link>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <Instagram className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No social projects yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first social content project to get started.
            </p>
            <Link href="/dashboard/social/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Project
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link key={project.id} href={`/dashboard/social/${project.id}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      {getPlatformIcon(project.platform)}
                      <CardTitle className="text-base">{project.name}</CardTitle>
                    </div>
                    <Badge className={getStatusColor(project.status)}>
                      {SOCIAL_PROJECT_STATUS_LABELS[project.status]}
                    </Badge>
                  </div>
                  <CardDescription>
                    {SOCIAL_PLATFORMS.find(p => p.code === project.platform)?.name || project.platform}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    Created {new Date(project.created_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
