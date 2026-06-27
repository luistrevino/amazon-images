'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ArrowLeft, Sparkles, Check, Pencil, Loader2, Image as ImageIcon, Lightbulb } from 'lucide-react'
import Link from 'next/link'
import type { ImageSlot, ImageRule, Insight } from '@/lib/types'

// Fallback labels for slot types that may not be in image_rules.
const SLOT_TYPE_LABELS: Record<string, string> = {
  main: 'Main Image',
  lifestyle: 'Lifestyle Image',
  infographic: 'Features Infographic',
  size_scale: 'Size & Scale',
  packaging: 'Packaging & Contents',
  detail: 'Detail Shot',
  social_proof: 'Social Proof',
  contents: 'Contents',
}

export default function BriefsPage() {
  const params = useParams()
  const projectId = params.id as string

  const [slots, setSlots] = useState<ImageSlot[]>([])
  const [rules, setRules] = useState<ImageRule[]>([])
  const [insights, setInsights] = useState<Insight | null>(null)
  const [summary, setSummary] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [editingSlot, setEditingSlot] = useState<string | null>(null)
  const [editedBrief, setEditedBrief] = useState('')
  const [saving, setSaving] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  // Auto-generate briefs when insights are available but no slots exist
  useEffect(() => {
    if (!loading && insights && slots.length === 0 && !generating) {
      generateBriefs()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, insights, slots.length])

  async function loadData() {
    setLoading(true)

    const { data: rulesData } = await supabase
      .from('image_rules')
      .select('*')
      .eq('active', true)
      .order('slot_number')
    if (rulesData) setRules(rulesData)

    const { data: slotsData } = await supabase
      .from('image_slots')
      .select('*')
      .eq('project_id', projectId)
      .order('slot_number')
    if (slotsData) setSlots(slotsData)

    const { data: insightsData } = await supabase
      .from('insights')
      .select('*')
      .eq('project_id', projectId)
      .single()
    if (insightsData) setInsights(insightsData)

    const { data: projectData } = await supabase
      .from('projects')
      .select('brief_summary')
      .eq('id', projectId)
      .single()
    if (projectData?.brief_summary) setSummary(projectData.brief_summary)

    setLoading(false)
  }

  async function generateBriefs() {
    setGenerating(true)
    try {
      const response = await fetch('/api/generate-briefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      })
      if (response.ok) {
        await loadData()
      }
    } catch (error) {
      console.error('Error generating briefs:', error)
    }
    setGenerating(false)
  }

  async function saveBrief(slotId: string) {
    setSaving(true)
    const { error } = await supabase
      .from('image_slots')
      .update({ brief: editedBrief, approved: true })
      .eq('id', slotId)
    if (!error) {
      setSlots(slots.map(s => (s.id === slotId ? { ...s, brief: editedBrief, approved: true } : s)))
      setEditingSlot(null)
    }
    setSaving(false)
  }

  async function approveSlot(slotId: string) {
    const { error } = await supabase
      .from('image_slots')
      .update({ approved: true })
      .eq('id', slotId)
    if (!error) {
      setSlots(slots.map(s => (s.id === slotId ? { ...s, approved: true } : s)))
    }
  }

  async function toggleInclude(slotId: string, include: boolean) {
    setSlots(slots.map(s => (s.id === slotId ? { ...s, include_in_generation: include } : s)))
    await supabase.from('image_slots').update({ include_in_generation: include }).eq('id', slotId)
  }

  const ruleFor = (slotType: string) => rules.find(r => r.slot_type === slotType)
  const labelFor = (slotType: string) =>
    ruleFor(slotType)?.display_name || SLOT_TYPE_LABELS[slotType] || slotType

  const includedSlots = slots.filter(s => s.include_in_generation)
  const allApproved = includedSlots.length > 0 && includedSlots.every(s => s.approved === true)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/projects/${projectId}/features`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Image Plan</h1>
            <p className="text-muted-foreground">Review the recommended images, then generate the ones you want</p>
          </div>
        </div>

        <div className="flex gap-3">
          {slots.length > 0 && (
            <Button variant="outline" onClick={generateBriefs} disabled={generating}>
              {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              Regenerate
            </Button>
          )}
          {allApproved && (
            <Link href={`/dashboard/projects/${projectId}/generate`}>
              <Button>
                <ImageIcon className="mr-2 h-4 w-4" />
                Generate Images
              </Button>
            </Link>
          )}
        </div>
      </div>

      {!insights && (
        <Card className="border-warning bg-warning/5">
          <CardContent className="pt-6">
            <p className="text-sm text-warning-foreground">
              Please complete the analysis step first to generate strategic briefs based on customer insights.
            </p>
            <Link href={`/dashboard/projects/${projectId}/analysis`}>
              <Button variant="outline" className="mt-4">Go to Analysis</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {slots.length === 0 && insights && generating && (
        <Card>
          <CardContent className="pt-6 text-center py-12">
            <Loader2 className="h-12 w-12 mx-auto text-primary mb-4 animate-spin" />
            <h3 className="text-lg font-medium mb-2">Designing your image plan...</h3>
            <p className="text-muted-foreground">
              Choosing which images this product needs based on your analysis.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Overall recommendation summary (D5) */}
      {summary && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="w-4 h-4 text-primary" />
              Why these images
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Dynamic list of proposed images */}
      {slots.length > 0 && (
        <div className="space-y-4">
          {slots.map((slot, index) => {
            const rule = ruleFor(slot.slot_type)
            const included = slot.include_in_generation
            return (
              <Card key={slot.id} className={included ? '' : 'opacity-60'}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <span className="text-muted-foreground">{index + 1}.</span>
                        {labelFor(slot.slot_type)}
                        {slot.slot_type === 'main' && <Badge variant="default">Main</Badge>}
                        <Badge variant={slot.approved ? 'default' : 'secondary'}>
                          {slot.approved ? 'approved' : 'pending'}
                        </Badge>
                      </CardTitle>
                      {rule?.description && <CardDescription>{rule.description}</CardDescription>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-muted-foreground">{included ? 'Generate' : 'Skipped'}</span>
                      <Switch
                        checked={included}
                        onCheckedChange={(v) => toggleInclude(slot.id, v)}
                        aria-label="Include in generation"
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Justification (D5) */}
                  {slot.justification && (
                    <div className="rounded-md bg-muted/50 p-3 text-sm">
                      <span className="font-medium">Why: </span>
                      {slot.justification}
                    </div>
                  )}

                  <div>
                    <h4 className="font-medium mb-2 text-sm">Strategic Brief</h4>
                    {editingSlot === slot.id ? (
                      <div className="space-y-3">
                        <Textarea
                          value={editedBrief}
                          onChange={(e) => setEditedBrief(e.target.value)}
                          rows={6}
                          className="text-sm"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => saveBrief(slot.id)} disabled={saving}>
                            {saving ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Check className="mr-2 h-3 w-3" />}
                            Save & Approve
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setEditingSlot(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-card border rounded-md p-4">
                        <p className="text-sm whitespace-pre-wrap">{slot.brief}</p>
                      </div>
                    )}
                  </div>

                  {editingSlot !== slot.id && included && (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingSlot(slot.id)
                          setEditedBrief(slot.brief || '')
                        }}
                      >
                        <Pencil className="mr-2 h-3 w-3" />
                        Edit
                      </Button>
                      {!slot.approved && (
                        <Button size="sm" onClick={() => approveSlot(slot.id)}>
                          <Check className="mr-2 h-3 w-3" />
                          Approve
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {slots.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">
                  {includedSlots.filter(s => s.approved).length} of {includedSlots.length} selected images approved
                </p>
                <p className="text-sm text-muted-foreground">
                  Approve the images you want, or toggle off the ones you don&apos;t need
                </p>
              </div>
              {allApproved && (
                <Link href={`/dashboard/projects/${projectId}/generate`}>
                  <Button size="lg">
                    <ImageIcon className="mr-2 h-4 w-4" />
                    Generate Images
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
