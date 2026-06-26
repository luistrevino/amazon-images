'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field'
import { ArrowLeft, Loader2, Instagram } from 'lucide-react'
import Link from 'next/link'
import { SOCIAL_PLATFORMS, LANGUAGES } from '@/lib/types'

export default function NewSocialProjectPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [platform, setPlatform] = useState('instagram')
  const [language, setLanguage] = useState('en')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    
    if (!name.trim()) {
      setError('Please enter a project name')
      return
    }

    setLoading(true)
    setError(null)

    const supabase = createClient()
    
    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setError('You must be logged in')
      setLoading(false)
      return
    }

    // Create the social project
    const { data, error: insertError } = await supabase
      .from('social_projects')
      .insert({
        user_id: user.id,
        name: name.trim(),
        platform,
        language,
        status: 'questionnaire',
      })
      .select()
      .single()

    if (insertError) {
      setError(insertError.message)
      setLoading(false)
      return
    }

    // Redirect to questionnaire
    router.push(`/dashboard/social/${data.id}/questionnaire`)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/social">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">New Social Project</h1>
          <p className="text-muted-foreground">
            Create content for your social media accounts
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Instagram className="h-5 w-5" />
            Project Details
          </CardTitle>
          <CardDescription>
            Tell us about your brand and what platform you are creating content for.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 text-sm text-red-600 bg-red-50 rounded-lg">
                {error}
              </div>
            )}

            <Field>
              <FieldLabel htmlFor="name">Project Name *</FieldLabel>
              <FieldDescription>A name to identify this content project.</FieldDescription>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Summer Campaign 2024"
                disabled={loading}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="platform">Platform *</FieldLabel>
              <FieldDescription>Which platform are you creating content for?</FieldDescription>
              <Select value={platform} onValueChange={setPlatform} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Select platform" />
                </SelectTrigger>
                <SelectContent>
                  {SOCIAL_PLATFORMS.map((p) => (
                    <SelectItem key={p.code} value={p.code}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="language">Content Language *</FieldLabel>
              <FieldDescription>What language should the content be in?</FieldDescription>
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

            <div className="flex justify-end gap-3 pt-4">
              <Link href="/dashboard/social">
                <Button type="button" variant="outline" disabled={loading}>
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Continue to Questionnaire'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
