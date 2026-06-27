import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { 
  ArrowLeft, 
  Upload, 
  Search, 
  FileText, 
  Image as ImageIcon, 
  Download,
  CheckCircle2,
  Circle,
  Loader2,
  ListChecks
} from 'lucide-react'
import { PROJECT_STATUS_LABELS, MARKETPLACES } from '@/lib/types'
import type { Project, ProductPhoto, AmazonData, Insights, ImageSlot } from '@/lib/types'
import { ProjectActions } from '@/components/dashboard/project-actions'

interface ProjectPageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectPage({ params }: ProjectPageProps) {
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

  // Fetch related data
  const [photosResult, amazonDataResult, insightsResult, slotsResult] = await Promise.all([
    supabase.from('product_photos').select('*').eq('project_id', id),
    supabase.from('amazon_data').select('*').eq('project_id', id),
    supabase.from('insights').select('*').eq('project_id', id).single(),
    supabase.from('image_slots').select('*').eq('project_id', id).order('slot_number'),
  ])

  const photos = photosResult.data || []
  const amazonData = amazonDataResult.data || []
  const insights = insightsResult.data
  const slots = slotsResult.data || []

  const marketplace = MARKETPLACES.find(m => m.code === project.marketplace)
  // Image counts are dynamic now — only the images the seller chose to include.
  const includedSlots = slots.filter(s => s.include_in_generation !== false)
  const approvedSlots = includedSlots.filter(s => s.approved).length
  const generatedSlots = includedSlots.filter(s => s.generated_image_url).length
  const briefsDone = includedSlots.length > 0 && includedSlots.every(s => s.approved)
  const generateDone = includedSlots.length > 0 && generatedSlots >= includedSlots.length

  // Calculate progress
  const getProgress = () => {
    switch (project.status) {
      case 'draft': return 0
      case 'uploading': return 15
      case 'analyzing': return 35
      case 'brief_ready': return 55
      case 'reviewing': return 70
      case 'generating': return 85
      case 'completed': return 100
      default: return 0
    }
  }

  const steps = [
    { 
      id: 'upload', 
      label: 'Upload Photos', 
      description: 'Add your product photos',
      icon: Upload,
      completed: photos.length > 0,
      current: project.status === 'draft' || project.status === 'uploading',
      href: `/dashboard/projects/${id}/upload`
    },
    { 
      id: 'analyze', 
      label: 'Analyze Reviews', 
      description: 'Scrape and analyze Amazon data',
      icon: Search,
      completed: amazonData.length > 0 && insights !== null,
      current: project.status === 'analyzing',
      href: `/dashboard/projects/${id}/analysis`
    },
    {
      id: 'features',
      label: 'Confirm Features',
      description: 'Choose what to highlight',
      icon: ListChecks,
      completed: briefsDone,
      current: project.status === 'features',
      href: `/dashboard/projects/${id}/features`
    },
    {
      id: 'brief',
      label: 'Review Plan',
      description: 'Review the recommended images',
      icon: FileText,
      completed: briefsDone,
      current: project.status === 'brief_ready' || project.status === 'briefs_ready' || project.status === 'reviewing',
      href: `/dashboard/projects/${id}/briefs`
    },
    {
      id: 'generate',
      label: 'Generate Images',
      description: 'Create and download images',
      icon: ImageIcon,
      completed: generateDone,
      current: project.status === 'generating' || project.status === 'completed',
      href: `/dashboard/projects/${id}/generate`
    },
  ]

  return (
    <div>
      {/* Back Button */}
      <Button variant="ghost" asChild className="mb-6">
        <Link href="/dashboard">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Projects
        </Link>
      </Button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <Badge variant="outline">{PROJECT_STATUS_LABELS[project.status as Project['status']]}</Badge>
          </div>
          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
            <span className={project.main_asin ? 'font-mono' : ''}>
              {project.main_asin ? `ASIN: ${project.main_asin}` : 'No ASIN (provided details)'}
            </span>
            <span>{marketplace?.name || project.marketplace}</span>
            <span>{project.competitor_asins?.length || 0} competitors</span>
          </div>
        </div>
        <ProjectActions project={project} />
      </div>

      {/* Progress */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Progress</span>
            <span className="text-sm text-muted-foreground">{getProgress()}%</span>
          </div>
          <Progress value={getProgress()} className="h-2" />
        </CardContent>
      </Card>

      {/* Steps */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {steps.map((step, index) => {
          const StepIcon = step.icon
          return (
            <Link key={step.id} href={step.href}>
              <Card className={`h-full transition-all hover:shadow-md ${
                step.current ? 'ring-2 ring-primary' : ''
              } ${step.completed ? 'bg-primary/5' : ''}`}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      step.completed 
                        ? 'bg-primary text-primary-foreground' 
                        : step.current 
                          ? 'bg-primary/10 text-primary'
                          : 'bg-muted text-muted-foreground'
                    }`}>
                      <StepIcon className="w-5 h-5" />
                    </div>
                    {step.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-primary" />
                    ) : step.current ? (
                      <Loader2 className="w-5 h-5 text-primary animate-spin" />
                    ) : (
                      <Circle className="w-5 h-5 text-muted-foreground/30" />
                    )}
                  </div>
                  <h3 className="font-semibold mb-1">{step.label}</h3>
                  <p className="text-sm text-muted-foreground">{step.description}</p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Quick Stats */}
      {(photos.length > 0 || amazonData.length > 0 || slots.length > 0) && (
        <div className="grid sm:grid-cols-3 gap-4 mt-8">
          <Card>
            <CardContent className="pt-6">
              <div className="text-3xl font-bold">{photos.length}</div>
              <p className="text-sm text-muted-foreground">Photos Uploaded</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-3xl font-bold">
                {amazonData.reduce((acc, d) => acc + (d.reviews?.length || 0), 0)}
              </div>
              <p className="text-sm text-muted-foreground">Reviews Analyzed</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-3xl font-bold">{generatedSlots}/7</div>
              <p className="text-sm text-muted-foreground">Images Generated</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
