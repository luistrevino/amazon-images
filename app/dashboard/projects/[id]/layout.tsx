import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { ProjectStepper } from '@/components/dashboard/project-stepper'
import { ProjectActions } from '@/components/dashboard/project-actions'
import { getProjectSteps } from '@/lib/project-steps'
import { PROJECT_STATUS_LABELS } from '@/lib/types'
import type { Project } from '@/lib/types'

interface ProjectLayoutProps {
  children: React.ReactNode
  params: Promise<{ id: string }>
}

export default async function ProjectLayout({ children, params }: ProjectLayoutProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single()

  if (!project) {
    notFound()
  }

  // Counts that drive step completion (mirrors the hub's logic, now shared).
  const [{ count: photosCount }, { data: insights }, { data: slots }] = await Promise.all([
    supabase.from('product_photos').select('*', { count: 'exact', head: true }).eq('project_id', id),
    supabase.from('insights').select('id').eq('project_id', id).maybeSingle(),
    supabase.from('image_slots').select('approved, include_in_generation, generated_image_url').eq('project_id', id),
  ])

  const includedSlots = (slots || []).filter(s => s.include_in_generation !== false)
  const briefsApproved = includedSlots.length > 0 && includedSlots.every(s => s.approved)
  const imagesGenerated = includedSlots.length > 0 && includedSlots.every(s => s.generated_image_url)

  const steps = getProjectSteps(id, {
    photosCount: photosCount || 0,
    hasInsights: insights !== null,
    slotsExist: (slots || []).length > 0,
    briefsApproved,
    imagesGenerated,
  })

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/dashboard">Projects</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{project.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{project.name}</h1>
          <Badge variant="outline">{PROJECT_STATUS_LABELS[project.status as Project['status']] || project.status}</Badge>
        </div>
        <ProjectActions project={project as Project} />
      </div>

      {/* Persistent step navigation */}
      <ProjectStepper steps={steps} />

      {children}
    </div>
  )
}
