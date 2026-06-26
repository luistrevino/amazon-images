'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, Save, Pencil, X, Cpu, Image } from 'lucide-react'
import { FAL_MODELS, PHOTO_VIEW_TYPES, type ImageRule } from '@/lib/types'

export default function ImageRulesPage() {
  const [rules, setRules] = useState<ImageRule[]>([])
  const [loading, setLoading] = useState(true)
  const [editingRule, setEditingRule] = useState<string | null>(null)
  const [editedRule, setEditedRule] = useState<Partial<ImageRule>>({})
  const [saving, setSaving] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    loadRules()
  }, [])

  async function loadRules() {
    setLoading(true)
    const { data } = await supabase
      .from('image_rules')
      .select('*')
      .order('slot_number')
    
    if (data) setRules(data)
    setLoading(false)
  }

  function startEditing(rule: ImageRule) {
    setEditingRule(rule.id)
    setEditedRule({ ...rule })
  }

  function cancelEditing() {
    setEditingRule(null)
    setEditedRule({})
  }

  async function saveRule() {
    if (!editingRule) return
    setSaving(true)

    const { error } = await supabase
      .from('image_rules')
      .update({
        display_name: editedRule.display_name,
        description: editedRule.description,
        amazon_guidelines: editedRule.amazon_guidelines,
        best_practices: editedRule.best_practices,
        prompt_template: editedRule.prompt_template,
        fal_model: editedRule.fal_model,
        preferred_photo_view: editedRule.preferred_photo_view,
        active: editedRule.active,
      })
      .eq('id', editingRule)

    if (!error) {
      setRules(rules.map(r => 
        r.id === editingRule ? { ...r, ...editedRule } as ImageRule : r
      ))
      setEditingRule(null)
      setEditedRule({})
    }

    setSaving(false)
  }

  async function toggleActive(ruleId: string, active: boolean) {
    const { error } = await supabase
      .from('image_rules')
      .update({ active })
      .eq('id', ruleId)

    if (!error) {
      setRules(rules.map(r => 
        r.id === ruleId ? { ...r, active } : r
      ))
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
      <div>
        <h1 className="text-3xl font-bold">Image Rules</h1>
        <p className="text-muted-foreground">
          Configure rules and prompt templates for each Amazon image slot
        </p>
      </div>

      <div className="space-y-4">
        {rules.map(rule => (
          <Card key={rule.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="text-lg font-bold">
                    {rule.slot_number}
                  </Badge>
                  <div>
                    {editingRule === rule.id ? (
                      <Input
                        value={editedRule.display_name || ''}
                        onChange={e => setEditedRule({ ...editedRule, display_name: e.target.value })}
                        className="font-semibold"
                      />
                    ) : (
                      <CardTitle>{rule.display_name}</CardTitle>
                    )}
                    <CardDescription>{rule.slot_type}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Active</span>
                    <Switch
                      checked={editingRule === rule.id ? editedRule.active : rule.active}
                      onCheckedChange={checked => {
                        if (editingRule === rule.id) {
                          setEditedRule({ ...editedRule, active: checked })
                        } else {
                          toggleActive(rule.id, checked)
                        }
                      }}
                    />
                  </div>
                  {editingRule === rule.id ? (
                    <>
                      <Button size="sm" onClick={saveRule} disabled={saving}>
                        {saving ? (
                          <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="mr-2 h-3 w-3" />
                        )}
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={cancelEditing}>
                        <X className="h-4 w-4" />
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => startEditing(rule)}>
                      <Pencil className="mr-2 h-3 w-3" />
                      Edit
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {editingRule === rule.id ? (
                <>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium">Description</label>
                    <Textarea
                      value={editedRule.description || ''}
                      onChange={e => setEditedRule({ ...editedRule, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium">Amazon Guidelines</label>
                    <Textarea
                      value={editedRule.amazon_guidelines || ''}
                      onChange={e => setEditedRule({ ...editedRule, amazon_guidelines: e.target.value })}
                      rows={3}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium">Best Practices</label>
                    <Textarea
                      value={editedRule.best_practices || ''}
                      onChange={e => setEditedRule({ ...editedRule, best_practices: e.target.value })}
                      rows={3}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium">Prompt Template</label>
                    <Textarea
                      value={editedRule.prompt_template || ''}
                      onChange={e => setEditedRule({ ...editedRule, prompt_template: e.target.value })}
                      rows={4}
                      className="font-mono text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Cpu className="h-4 w-4" />
                      AI Model
                    </label>
                    <Select
                      value={editedRule.fal_model || ''}
                      onValueChange={value => setEditedRule({ ...editedRule, fal_model: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a model" />
                      </SelectTrigger>
                      <SelectContent>
                        {FAL_MODELS.map(model => (
                          <SelectItem key={model.id} value={model.id}>
                            <div className="flex flex-col">
                              <span>{model.name}</span>
                              <span className="text-xs text-muted-foreground">{model.description}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Image className="h-4 w-4" />
                      Preferred Photo View
                    </label>
                    <Select
                      value={editedRule.preferred_photo_view || ''}
                      onValueChange={value => setEditedRule({ ...editedRule, preferred_photo_view: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select preferred photo view" />
                      </SelectTrigger>
                      <SelectContent>
                        {PHOTO_VIEW_TYPES.map(viewType => (
                          <SelectItem key={viewType} value={viewType}>
                            {viewType.charAt(0).toUpperCase() + viewType.slice(1)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Which product photo view should be used when generating this image type
                    </p>
                  </div>
                </>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="font-medium text-sm mb-1">Description</h4>
                    <p className="text-sm text-muted-foreground">{rule.description}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-1">Amazon Guidelines</h4>
                    <p className="text-sm text-muted-foreground line-clamp-3">{rule.amazon_guidelines}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-1">Best Practices</h4>
                    <p className="text-sm text-muted-foreground line-clamp-3">{rule.best_practices}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-1">Prompt Template</h4>
                    <p className="text-sm text-muted-foreground font-mono line-clamp-3">{rule.prompt_template}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-1 flex items-center gap-2">
                      <Cpu className="h-3 w-3" />
                      AI Model
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {FAL_MODELS.find(m => m.id === rule.fal_model)?.name || rule.fal_model || 'Not configured'}
                    </p>
                  </div>
                  <div>
                    <h4 className="font-medium text-sm mb-1 flex items-center gap-2">
                      <Image className="h-3 w-3" />
                      Preferred Photo View
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {rule.preferred_photo_view ? rule.preferred_photo_view.charAt(0).toUpperCase() + rule.preferred_photo_view.slice(1) : 'Not specified'}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
