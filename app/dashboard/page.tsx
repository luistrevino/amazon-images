import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Empty, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from '@/components/ui/empty'
import { Plus, FolderOpen, ArrowRight } from 'lucide-react'
import { PROJECT_STATUS_LABELS } from '@/lib/types'
import type { Project } from '@/lib/types'

export default async function DashboardPage() {
  const supabase = await createClient()
  
  const { data: projects } = await supabase
    .from('projects')
    .select('*')
    .order('updated_at', { ascending: false })

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-muted-foreground">
            Manage your Amazon product image projects
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/projects/new">
            <Plus className="w-4 h-4 mr-2" />
            New Project
          </Link>
        </Button>
      </div>

      {/* Projects Grid */}
      {projects && projects.length > 0 ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((project: Project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16">
            <Empty>
              <EmptyMedia variant="icon">
                <FolderOpen className="size-5" />
              </EmptyMedia>
              <EmptyTitle>No projects yet</EmptyTitle>
              <EmptyDescription>
                Create your first project to start generating professional Amazon images.
              </EmptyDescription>
              <EmptyContent>
                <Button asChild>
                  <Link href="/dashboard/projects/new">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Project
                  </Link>
                </Button>
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function ProjectCard({ project }: { project: Project }) {
  const statusColors: Record<Project['status'], string> = {
    draft: 'bg-muted text-muted-foreground',
    uploading: 'bg-blue-100 text-blue-700',
    analyzing: 'bg-amber-100 text-amber-700',
    brief_ready: 'bg-primary/10 text-primary',
    reviewing: 'bg-primary/10 text-primary',
    generating: 'bg-amber-100 text-amber-700',
    completed: 'bg-green-100 text-green-700',
  }

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-lg">{project.name}</CardTitle>
          <Badge className={statusColors[project.status]}>
            {PROJECT_STATUS_LABELS[project.status]}
          </Badge>
        </div>
        <CardDescription className={project.main_asin ? 'font-mono text-xs' : 'text-xs'}>
          {project.main_asin ? `ASIN: ${project.main_asin}` : (project.product_summary || 'No ASIN')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            {project.competitor_asins?.length || 0} competitors
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/dashboard/projects/${project.id}`}>
              View
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
