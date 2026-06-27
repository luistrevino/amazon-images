'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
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
  const [productSummary, setProductSummary] = useState('')
  const [productDescription, setProductDescription] = useState('')
  const [packQuantity, setPackQuantity] = useState('')
  const [competitorAsins, setCompetitorAsins] = useState<string[]>([])
  const [competitorInput, setCompetitorInput] = useState('')
  const [marketplace, setMarketplace] = useState('com')
  const [language, setLanguage] = useState('en')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Normalize a competitor entry: bare 10-char ASINs are uppercased; URLs are
  // kept as-is (the scrape step extracts the ASIN or reads the page text).
  function normalizeCompetitor(raw: string): string {
    const v = raw.trim()
    if (/^[a-z0-9]{10}$/i.test(v)) return v.toUpperCase()
    return v
  }

  function addCompetitor() {
    // Allow pasting several at once, separated by commas or newlines.
    const entries = competitorInput
      .split(/[\n,]+/)
      .map(normalizeCompetitor)
      .filter(Boolean)

    if (entries.length === 0) return

    const next = [...competitorAsins]
    for (const entry of entries) {
      if (next.length >= 5) {
        setError('Maximum 5 competitors allowed')
        break
      }
      if (!next.includes(entry) && entry !== mainAsin.trim().toUpperCase()) {
        next.push(entry)
      }
    }
    setCompetitorAsins(next)
    setCompetitorInput('')
    if (next.length < 5) setError(null)
  }

  function removeCompetitor(asin: string) {
    setCompetitorAsins(competitorAsins.filter(a => a !== asin))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const asin = mainAsin.trim().toUpperCase()
    const summary = productSummary.trim()
    const description = productDescription.trim()

    // G1: a product can be defined by its ASIN OR by a title + description
    // (for products not yet listed on Amazon).
    if (!asin && (!summary || !description)) {
      setError('Provide your product ASIN, or fill in the product title and description.')
      setLoading(false)
      return
    }

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }

    const defaultName = asin ? `Project ${asin}` : (summary.slice(0, 60) || 'New Project')

    const { data, error: insertError } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        name: name.trim() || defaultName,
        main_asin: asin || null,
        product_summary: summary || null,
        product_description: description || null,
        pack_quantity: packQuantity.trim() ? parseInt(packQuantity, 10) || null : null,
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
              <FieldLabel htmlFor="mainAsin">Main Product ASIN</FieldLabel>
              <FieldDescription>
                The ASIN of your product on Amazon. Leave empty if your product is not listed
                yet — just fill in the title and description below instead.
              </FieldDescription>
              <Input
                id="mainAsin"
                placeholder="e.g., B08N5WRWNW"
                value={mainAsin}
                onChange={(e) => setMainAsin(e.target.value.toUpperCase())}
                disabled={loading}
                className="font-mono"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="productSummary">Product Title / Summary</FieldLabel>
              <FieldDescription>
                Required if you don&apos;t have an ASIN. A short title describing your product.
              </FieldDescription>
              <Input
                id="productSummary"
                placeholder="e.g., 100% Natural Cat Litter, Unscented, 10 lb"
                value={productSummary}
                onChange={(e) => setProductSummary(e.target.value)}
                disabled={loading}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="productDescription">Product Description</FieldLabel>
              <FieldDescription>
                Required if you don&apos;t have an ASIN. Describe the benefits and key
                features (not just specs) — what makes your product worth buying.
              </FieldDescription>
              <Textarea
                id="productDescription"
                placeholder="e.g., Made from natural minerals, naturally white with no additives. Superior odor control thanks to its mineral structure. Low dust, long lasting..."
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                disabled={loading}
                rows={4}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="packQuantity">Units per pack (Optional)</FieldLabel>
              <FieldDescription>
                If your product is sold as a multipack, enter how many units (e.g. 4, 10, 120)
                so the images communicate the quantity clearly.
              </FieldDescription>
              <Input
                id="packQuantity"
                type="number"
                min={1}
                placeholder="e.g., 4"
                value={packQuantity}
                onChange={(e) => setPackQuantity(e.target.value)}
                disabled={loading}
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
              <FieldLabel htmlFor="competitors">Competitors (Optional)</FieldLabel>
              <FieldDescription>
                Add up to 5 competitors to analyze. Paste an Amazon ASIN, an Amazon product URL,
                or a product URL from another store (Mercado Libre, your own site, etc.). Press
                Enter or the + button to add; you can paste several separated by commas.
              </FieldDescription>
              <div className="flex gap-2">
                <Input
                  id="competitors"
                  placeholder="e.g., B09XYZ1234  or  https://www.amazon.com/dp/B09XYZ1234"
                  value={competitorInput}
                  onChange={(e) => setCompetitorInput(e.target.value)}
                  disabled={loading || competitorAsins.length >= 5}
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
