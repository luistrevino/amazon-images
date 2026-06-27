'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Plus, X, ArrowRight, Loader2, Info } from 'lucide-react'
import type { CompetitorFeature, RecommendedFeature, ConfirmedFeature } from '@/lib/types'

interface FeatureConfirmationProps {
  projectId: string
  competitorFeatures: CompetitorFeature[]
  recommendedFeatures: RecommendedFeature[]
  confirmedFeatures: ConfirmedFeature[]
}

interface EditableFeature {
  feature: string
  justification?: string
  include: boolean
  custom?: boolean
}

export function FeatureConfirmation({
  projectId,
  competitorFeatures,
  recommendedFeatures,
  confirmedFeatures,
}: FeatureConfirmationProps) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)

  // Seed the editable list from recommended features, applying any previously
  // confirmed include/exclude decisions, then add any custom confirmed features.
  const [items, setItems] = useState<EditableFeature[]>(() => {
    const byName = new Map(confirmedFeatures.map(f => [f.feature, f]))
    const seeded: EditableFeature[] = recommendedFeatures.map(rf => ({
      feature: rf.feature,
      justification: rf.justification,
      include: byName.has(rf.feature) ? byName.get(rf.feature)!.include : true,
    }))
    const recommendedNames = new Set(recommendedFeatures.map(r => r.feature))
    const customs = confirmedFeatures
      .filter(f => !recommendedNames.has(f.feature))
      .map(f => ({ feature: f.feature, include: f.include, custom: true }))
    return [...seeded, ...customs]
  })

  const [newFeature, setNewFeature] = useState('')

  function toggle(index: number, value: boolean) {
    setItems(items.map((it, i) => (i === index ? { ...it, include: value } : it)))
  }

  function remove(index: number) {
    setItems(items.filter((_, i) => i !== index))
  }

  function addCustom() {
    const f = newFeature.trim()
    if (!f) return
    if (items.some(it => it.feature.toLowerCase() === f.toLowerCase())) {
      setNewFeature('')
      return
    }
    setItems([...items, { feature: f, include: true, custom: true }])
    setNewFeature('')
  }

  async function saveAndContinue() {
    setSaving(true)
    const supabase = createClient()

    const confirmed: ConfirmedFeature[] = items.map(it => ({
      feature: it.feature,
      include: it.include,
    }))

    await supabase
      .from('insights')
      .update({ confirmed_features: confirmed })
      .eq('project_id', projectId)

    router.push(`/dashboard/projects/${projectId}/briefs`)
  }

  return (
    <div className="space-y-6">
      {/* What competitors emphasize (informational) */}
      {competitorFeatures.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Info className="w-4 h-4 text-muted-foreground" />
              What competitors emphasize
            </CardTitle>
            <CardDescription>
              Pulled from competitor titles, bullets and descriptions — for context only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {competitorFeatures.map((cf, i) => (
                <Badge key={i} variant="secondary" title={cf.description || ''}>
                  {cf.feature}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommended features to highlight */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Features to highlight</CardTitle>
          <CardDescription>
            Check the ones that genuinely apply to your product. Don&apos;t claim something
            just because a competitor does — only highlight what your product actually offers.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No recommended features yet. Add the ones you want to highlight below.
            </p>
          )}
          {items.map((it, i) => (
            <div key={i} className="flex items-start gap-3 rounded-md border p-3">
              <Checkbox
                checked={it.include}
                onCheckedChange={(v) => toggle(i, v === true)}
                className="mt-1"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{it.feature}</span>
                  {it.custom && <Badge variant="outline" className="text-xs">your addition</Badge>}
                </div>
                {it.justification && (
                  <p className="text-xs text-muted-foreground mt-1">{it.justification}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => remove(i)}
                className="text-muted-foreground hover:text-destructive"
                aria-label="Remove feature"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}

          {/* Add custom feature */}
          <div className="flex gap-2 pt-2">
            <Input
              value={newFeature}
              onChange={(e) => setNewFeature(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addCustom()
                }
              }}
              placeholder="Add something else you want to highlight"
            />
            <Button type="button" variant="outline" onClick={addCustom} disabled={!newFeature.trim()}>
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={saveAndContinue} disabled={saving} size="lg">
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
          Continue to Briefs
          <ArrowRight className="w-4 h-4 ml-2" />
        </Button>
      </div>
    </div>
  )
}
