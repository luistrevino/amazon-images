'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, ArrowRight, Loader2, Check, FileText, Users, Sparkles, Image, Download } from 'lucide-react'
import Link from 'next/link'
import type { SocialProject, BrandQuestionnaire, AccountAnalysis, ContentBrief, GeneratedContent } from '@/lib/types'
import { SOCIAL_PROJECT_STATUS_LABELS } from '@/lib/types'

export default function SocialProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const router = useRouter()
  
  const [project, setProject] = useState<SocialProject | null>(null)
  const [questionnaire, setQuestionnaire] = useState<BrandQuestionnaire | null>(null)
  const [accounts, setAccounts] = useState<AccountAnalysis[]>([])
  const [briefs, setBriefs] = useState<ContentBrief[]>([])
  const [content, setContent] = useState<GeneratedContent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    const supabase = createClient()
    
    const [projectRes, questionnaireRes, accountsRes, briefsRes, contentRes] = await Promise.all([
      supabase.from('social_projects').select('*').eq('id', projectId).single(),
      supabase.from('brand_questionnaire').select('*').eq('social_project_id', projectId).single(),
      supabase.from('account_analysis').select('*').eq('social_project_id', projectId),
      supabase.from('content_briefs').select('*').eq('social_project_id', projectId),
      supabase.from('generated_content').select('*').eq('social_project_id', projectId),
    ])

    setProject(projectRes.data)
    setQuestionnaire(questionnaireRes.data)
    setAccounts(accountsRes.data || [])
    setBriefs(briefsRes.data || [])
    setContent(contentRes.data || [])
    setLoading(false)
  }

  function getNextStep(): { href: string; label: string } {
    if (!project) return { href: '', label: '' }
    
    switch (project.status) {
      case 'questionnaire':
        return { href: `/dashboard/social/${projectId}/questionnaire`, label: 'Continue Questionnaire' }
      case 'analyzing':
        return { href: `/dashboard/social/${projectId}/accounts`, label: 'Setup Accounts' }
      case 'briefing':
        return { href: `/dashboard/social/${projectId}/briefs`, label: 'Review Briefs' }
      case 'generating':
        return { href: `/dashboard/social/${projectId}/generate`, label: 'View Generation' }
      case 'completed':
        return { href: `/dashboard/social/${projectId}/download`, label: 'Download Content' }
      default:
        return { href: `/dashboard/social/${projectId}/questionnaire`, label: 'Start' }
    }
  }

  const steps = [
    { 
      id: 'questionnaire', 
      label: 'Brand Questionnaire', 
      icon: FileText,
      completed: !!questionnaire,
      href: `/dashboard/social/${projectId}/questionnaire`
    },
    { 
      id: 'accounts', 
      label: 'Account Analysis', 
      icon: Users,
      completed: accounts.length > 0,
      href: `/dashboard/social/${projectId}/accounts`
    },
    { 
      id: 'briefs', 
      label: 'Content Briefs', 
      icon: Sparkles,
      completed: briefs.length > 0,
      href: `/dashboard/social/${projectId}/briefs`
    },
    { 
      id: 'generate', 
      label: 'Generate Content', 
      icon: Image,
      completed: content.length > 0,
      href: `/dashboard/social/${projectId}/generate`
    },
    { 
      id: 'download', 
      label: 'Download', 
      icon: Download,
      completed: project?.status === 'completed',
      href: `/dashboard/social/${projectId}/download`
    },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p>Project not found</p>
        <Link href="/dashboard/social">
          <Button className="mt-4">Back to Projects</Button>
        </Link>
      </div>
    )
  }

  const nextStep = getNextStep()

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/social">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <Badge>{SOCIAL_PROJECT_STATUS_LABELS[project.status]}</Badge>
          </div>
          <p className="text-muted-foreground">Social Content Project</p>
        </div>
        <Link href={nextStep.href}>
          <Button>
            {nextStep.label}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Progress Steps */}
      <Card>
        <CardHeader>
          <CardTitle>Project Progress</CardTitle>
          <CardDescription>Complete each step to generate your social content</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <Link href={step.href}>
                  <div className="flex flex-col items-center gap-2 cursor-pointer group">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                      step.completed 
                        ? 'bg-green-500 text-white' 
                        : 'bg-muted text-muted-foreground group-hover:bg-muted/80'
                    }`}>
                      {step.completed ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <step.icon className="h-5 w-5" />
                      )}
                    </div>
                    <span className={`text-xs font-medium text-center max-w-[80px] ${
                      step.completed ? 'text-green-600' : 'text-muted-foreground'
                    }`}>
                      {step.label}
                    </span>
                  </div>
                </Link>
                {index < steps.length - 1 && (
                  <div className={`w-full h-0.5 mx-2 ${
                    step.completed ? 'bg-green-500' : 'bg-muted'
                  }`} style={{ minWidth: '40px' }} />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{questionnaire ? '5/5' : '0/5'}</div>
            <p className="text-sm text-muted-foreground">Questions Answered</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{accounts.length}</div>
            <p className="text-sm text-muted-foreground">Accounts Analyzed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{briefs.length}</div>
            <p className="text-sm text-muted-foreground">Content Briefs</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{content.length}</div>
            <p className="text-sm text-muted-foreground">Content Generated</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions based on status */}
      <div className="grid gap-4 md:grid-cols-2">
        {project.status === 'completed' && content.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Generated Content</CardTitle>
              <CardDescription>View and download your content pieces</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Link href={`/dashboard/social/${projectId}/generate`}>
                  <Button variant="outline">View All</Button>
                </Link>
                <Link href={`/dashboard/social/${projectId}/download`}>
                  <Button>
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {briefs.length > 0 && project.status !== 'completed' && (
          <Card>
            <CardHeader>
              <CardTitle>Content Briefs Ready</CardTitle>
              <CardDescription>{briefs.length} briefs waiting to be generated</CardDescription>
            </CardHeader>
            <CardContent>
              <Link href={`/dashboard/social/${projectId}/briefs`}>
                <Button>
                  Review & Generate
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
