import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FeatureConfirmation } from '@/components/dashboard/feature-confirmation'
import type { CompetitorFeature, RecommendedFeature, ConfirmedFeature } from '@/lib/types'

interface FeaturesPageProps {
  params: Promise<{ id: string }>
}

export default async function FeaturesPage({ params }: FeaturesPageProps) {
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

  const { data: insights } = await supabase
    .from('insights')
    .select('*')
    .eq('project_id', id)
    .single()

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h2 className="text-lg font-semibold">Confirm what to highlight</h2>
        <p className="text-muted-foreground text-sm">
          Based on the analysis, here&apos;s what your competitors emphasize and what we
          recommend you highlight. Confirm, edit, or add your own before we design the images.
        </p>
      </div>

      {!insights ? (
        <Card className="border-warning bg-warning/5">
          <CardHeader>
            <CardTitle className="text-base">Run the analysis first</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              We need the competitive analysis before confirming features.
            </p>
            <Button asChild variant="outline">
              <Link href={`/dashboard/projects/${id}/analysis`}>Go to Analysis</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <FeatureConfirmation
          projectId={id}
          competitorFeatures={(insights.competitor_features as CompetitorFeature[]) || []}
          recommendedFeatures={(insights.recommended_features as RecommendedFeature[]) || []}
          confirmedFeatures={(insights.confirmed_features as ConfirmedFeature[]) || []}
        />
      )}
    </div>
  )
}
