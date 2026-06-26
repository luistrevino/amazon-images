'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { ArrowLeft, Plus, X, AlertCircle } from 'lucide-react'
import { MARKETPLACES, LANGUAGES } from '@/lib/types'

export default function NewProjectPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [mainAsin, setMainAsin] = useState('')
  const [competitorAsins, setCompetitorAsins] = useState<string[]>([])
  const [competitorInput, setCompetitorInput] = useState('')
  const [marketplace, setMarketplace] = useState('com')
  const [language, setLanguage] = useState('en')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function addCompetitor() {
    const asin = competitorInput.trim().toUpperCase()
    if (asin && !competitorAsins.includes(asin) && asin !== mainAsin.toUpperCase()) {
      if (competitorAsins.length >= 5) {
        setError('Maximum 5 competitors allowed')
        return
      }
      setCompetitorAsins([...competitorAsins, asin])
      setCompetitorInput('')
      setError(null)
    }
  }

  function removeCompetitor(asin: string) {
    setCompetitorAsins(competitorAsins.filter(a => a !== asin))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!mainAsin.trim()) {
      setError('Main ASIN is required')
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }

    const { data, error: insertError } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        name: name.trim() || `Project ${mainAsin.toUpperCase()}`,
        main_asin: mainAsin.trim().toUpperCase(),
        competitor_asins: competitorAsins,
        marketplace,
        language,
        status: 'draft',
      })
      .select()
      .single()

    if (insertError) {
      setError(insertError.message)
      setLoading(false)
      return
    }

    router.push(`/dashboard/projects/${data.id}`)
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Back Button */}
      <Button variant="ghost" asChild className="mb-6">
        <Link href="/dashboard">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Projects
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Create New Project</CardTitle>
          <CardDescription>
            Set up a new product for image generation. Enter your main ASIN and optionally add competitors for analysis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel htmlFor="name">Project Name</FieldLabel>
              <FieldDescription>Optional. Defaults to your ASIN if left empty.</FieldDescription>
              <Input
                id="name"
                placeholder="e.g., Premium Yoga Mat Launch"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={loading}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="mainAsin">Main Product ASIN *</FieldLabel>
              <FieldDescription>The ASIN of your product on Amazon.</FieldDescription>
              <Input
                id="mainAsin"
                placeholder="e.g., B08N5WRWNW"
                value={mainAsin}
                onChange={(e) => setMainAsin(e.target.value.toUpperCase())}
                required
                disabled={loading}
                className="font-mono"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="marketplace">Amazon Marketplace *</FieldLabel>
              <FieldDescription>Select the Amazon marketplace for this product.</FieldDescription>
              <Select value={marketplace} onValueChange={setMarketplace} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select marketplace" />
                </SelectTrigger>
                <SelectContent>
                  {MARKETPLACES.map((mp) => (
                    <SelectItem key={mp.code} value={mp.code}>
                      {mp.name} ({mp.domain})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="language">Content Language *</FieldLabel>
              <FieldDescription>Select the language for generated content and briefs.</FieldDescription>
              <Select value={language} onValueChange={setLanguage} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code}>
                      {lang.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="competitors">Competitor ASINs (Optional)</FieldLabel>
              <FieldDescription>Add up to 5 competitor ASINs to analyze their reviews.</FieldDescription>
              <div className="flex gap-2">
                <Input
                  id="competitors"
                  placeholder="e.g., B09XYZ1234"
                  value={competitorInput}
                  onChange={(e) => setCompetitorInput(e.target.value.toUpperCase())}
                  disabled={loading || competitorAsins.length >= 5}
                  className="font-mono"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addCompetitor()
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={addCompetitor}
                  disabled={loading || competitorAsins.length >= 5 || !competitorInput.trim()}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {competitorAsins.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {competitorAsins.map((asin) => (
                    <Badge key={asin} variant="secondary" className="font-mono">
                      {asin}
                      <button
                        type="button"
                        onClick={() => removeCompetitor(asin)}
                        className="ml-2 hover:text-destructive"
                        disabled={loading}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </Field>

            <div className="flex gap-3 pt-4">
              <Button type="button" variant="outline" asChild className="flex-1">
                <Link href="/dashboard">Cancel</Link>
              </Button>
              <Button type="submit" className="flex-1" disabled={loading}>
                {loading ? <Spinner className="mr-2" /> : null}
                Create Project
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
