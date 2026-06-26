'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Sparkles, Check, Pencil, Loader2, Image as ImageIcon } from 'lucide-react'
import Link from 'next/link'
import type { ImageSlot, ImageRule, Insight } from '@/lib/types'

const SLOT_ICONS: Record<string, string> = {
  main: '1',
  lifestyle: '2',
  infographic: '3',
  size_scale: '4',
  packaging: '5',
  detail: '6',
  social_proof: '7',
}

export default function BriefsPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string
  
  const [slots, setSlots] = useState<ImageSlot[]>([])
  const [rules, setRules] = useState<ImageRule[]>([])
  const [insights, setInsights] = useState<Insight | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [editingSlot, setEditingSlot] = useState<string | null>(null)
  const [editedBrief, setEditedBrief] = useState('')
  const [saving, setSaving] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    loadData()
  }, [projectId])

  // Auto-generate briefs when insights are available but no slots exist
  useEffect(() => {
    if (!loading && insights && slots.length === 0 && !generating) {
      generateBriefs()
    }
  }, [loading, insights, slots.length])

  async function loadData() {
    setLoading(true)
    
    // Load image rules
    const { data: rulesData } = await supabase
      .from('image_rules')
      .select('*')
      .eq('active', true)
      .order('slot_number')

    if (rulesData) setRules(rulesData)

    // Load existing slots
    const { data: slotsData } = await supabase
      .from('image_slots')
      .select('*')
      .eq('project_id', projectId)
      .order('slot_number')

    if (slotsData) setSlots(slotsData)

    // Load insights
    const { data: insightsData } = await supabase
      .from('insights')
      .select('*')
      .eq('project_id', projectId)
      .single()

    if (insightsData) setInsights(insightsData)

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
      .update({ 
        brief: editedBrief,
        approved: true 
      })
      .eq('id', slotId)

    if (!error) {
      setSlots(slots.map(s => 
        s.id === slotId ? { ...s, brief: editedBrief, approved: true } : s
      ))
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
      setSlots(slots.map(s => 
        s.id === slotId ? { ...s, approved: true } : s
      ))
    }
  }

  const allApproved = slots.length === 7 && slots.every(s => s.approved === true)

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
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/projects/${projectId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Image Briefs</h1>
            <p className="text-muted-foreground">Review and customize briefs for each image slot</p>
          </div>
        </div>
        
        <div className="flex gap-3">
          {slots.length === 0 && (
            <Button onClick={generateBriefs} disabled={generating || !insights}>
              {generating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Generate Briefs
                </>
              )}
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
            <h3 className="text-lg font-medium mb-2">Generating Briefs...</h3>
            <p className="text-muted-foreground">
              Creating strategic briefs for all 7 Amazon image slots based on your analysis.
            </p>
          </CardContent>
        </Card>
      )}

      {slots.length > 0 && (
        <Tabs defaultValue={slots[0]?.slot_type || 'main'} className="space-y-4">
          <TabsList className="grid grid-cols-7 w-full">
            {rules.map(rule => {
              const slot = slots.find(s => s.slot_type === rule.slot_type)
              return (
                <TabsTrigger 
                  key={rule.slot_type} 
                  value={rule.slot_type}
                  className="relative"
                >
                  <span className="mr-1">{SLOT_ICONS[rule.slot_type]}</span>
                  <span className="hidden md:inline">{rule.display_name.split(' ')[0]}</span>
                  {slot?.approved && (
                    <Check className="h-3 w-3 ml-1 text-green-500" />
                  )}
                </TabsTrigger>
              )
            })}
          </TabsList>

          {rules.map(rule => {
            const slot = slots.find(s => s.slot_type === rule.slot_type)
            if (!slot) return null

            return (
              <TabsContent key={rule.slot_type} value={rule.slot_type}>
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          {rule.display_name}
                          <Badge variant={slot.approved ? 'default' : 'secondary'}>
                            {slot.approved ? 'approved' : 'pending'}
                          </Badge>
                        </CardTitle>
                        <CardDescription>{rule.description}</CardDescription>
                      </div>
                      <div className="flex gap-2">
                        {editingSlot !== slot.id && (
                          <>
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
                              <Button 
                                size="sm"
                                onClick={() => approveSlot(slot.id)}
                              >
                                <Check className="mr-2 h-3 w-3" />
                                Approve
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <h4 className="font-medium mb-2 text-sm">Amazon Guidelines</h4>
                        <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-md">
                          {rule.amazon_guidelines}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2 text-sm">Best Practices</h4>
                        <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-md">
                          {rule.best_practices}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-medium mb-2 text-sm">Strategic Brief</h4>
                      {editingSlot === slot.id ? (
                        <div className="space-y-3">
                          <Textarea
                            value={editedBrief}
                            onChange={(e) => setEditedBrief(e.target.value)}
                            rows={6}
                            className="font-mono text-sm"
                          />
                          <div className="flex gap-2">
                            <Button 
                              size="sm" 
                              onClick={() => saveBrief(slot.id)}
                              disabled={saving}
                            >
                              {saving ? (
                                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                              ) : (
                                <Check className="mr-2 h-3 w-3" />
                              )}
                              Save & Approve
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => setEditingSlot(null)}
                            >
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

                    
                  </CardContent>
                </Card>
              </TabsContent>
            )
          })}
        </Tabs>
      )}

      {slots.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">
                  {slots.filter(s => s.approved).length} of 7 briefs approved
                </p>
                <p className="text-sm text-muted-foreground">
                  Approve all briefs to proceed with image generation
                </p>
              </div>
              {allApproved && (
                <Link href={`/dashboard/projects/${projectId}/generate`}>
                  <Button size="lg">
                    <ImageIcon className="mr-2 h-4 w-4" />
                    Generate All Images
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
