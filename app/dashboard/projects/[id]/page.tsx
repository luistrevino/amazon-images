import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { ArrowRight } from 'lucide-react'
import { getProjectSteps, getProgressPercent } from '@/lib/project-steps'

interface ProjectPageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: project } = await supabase
    .from('projects')
    .select('id')
    .eq('id', id)
    .single()

  if (!project) {
    notFound()
  }

  // Related data for stats + step completion
  const [photosResult, amazonDataResult, insightsResult, slotsResult] = await Promise.all([
    supabase.from('product_photos').select('id', { count: 'exact' }).eq('project_id', id),
    supabase.from('amazon_data').select('reviews').eq('project_id', id),
    supabase.from('insights').select('id').eq('project_id', id).maybeSingle(),
    supabase.from('image_slots').select('approved, include_in_generation, generated_image_url').eq('project_id', id),
  ])

  const photos = photosResult.data || []
  const amazonData = amazonDataResult.data || []
  const insights = insightsResult.data
  const slots = slotsResult.data || []

  const includedSlots = slots.filter(s => s.include_in_generation !== false)
  const generatedCount = includedSlots.filter(s => s.generated_image_url).length
  const briefsApproved = includedSlots.length > 0 && includedSlots.every(s => s.approved)
  const imagesGenerated = includedSlots.length > 0 && includedSlots.every(s => s.generated_image_url)
  const reviewsAnalyzed = amazonData.reduce((acc, d) => acc + ((d.reviews as unknown[])?.length || 0), 0)

  const steps = getProjectSteps(id, {
    photosCount: photos.length,
    hasInsights: insights !== null,
    slotsExist: slots.length > 0,
    briefsApproved,
    imagesGenerated,
  })
  const progress = getProgressPercent(steps)
  const currentStep = steps.find(s => s.status === 'current') || steps[0]

  return (
    <div className="space-y-8">
      {/* Progress + continue */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Progress</span>
            <span className="text-sm text-muted-foreground">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
          {currentStep && (
            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                Next up: <span className="font-medium text-foreground">{currentStep.label}</span> — {currentStep.description}
              </p>
              <Button asChild>
                <Link href={currentStep.href}>
                  Continue
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      {(photos.length > 0 || amazonData.length > 0 || slots.length > 0) && (
        <div className="grid sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-3xl font-bold">{photos.length}</div>
              <p className="text-sm text-muted-foreground">Photos Uploaded</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-3xl font-bold">{reviewsAnalyzed}</div>
              <p className="text-sm text-muted-foreground">Reviews Analyzed</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-3xl font-bold">
                {generatedCount}{includedSlots.length > 0 ? `/${includedSlots.length}` : ''}
              </div>
              <p className="text-sm text-muted-foreground">Images Generated</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
