'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field'
import { ArrowLeft, ArrowRight, Loader2, User, Users, Plus, X, Instagram } from 'lucide-react'
import Link from 'next/link'
import type { SocialProject, AccountAnalysis } from '@/lib/types'

export default function AccountsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const router = useRouter()
  
  const [project, setProject] = useState<SocialProject | null>(null)
  const [ownAccount, setOwnAccount] = useState('')
  const [competitors, setCompetitors] = useState<string[]>(['', ''])
  const [existingAccounts, setExistingAccounts] = useState<AccountAnalysis[]>([])
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    const supabase = createClient()
    
    const { data: projectData } = await supabase
      .from('social_projects')
      .select('*')
      .eq('id', projectId)
      .single()
    
    setProject(projectData)

    const { data: accountsData } = await supabase
      .from('account_analysis')
      .select('*')
      .eq('social_project_id', projectId)

    if (accountsData && accountsData.length > 0) {
      setExistingAccounts(accountsData)
      const own = accountsData.find(a => a.account_type === 'own')
      const comps = accountsData.filter(a => a.account_type === 'competitor')
      
      if (own) setOwnAccount(own.account_handle)
      if (comps.length > 0) {
        setCompetitors(comps.map(c => c.account_handle))
      }
    }

    setLoading(false)
  }

  function formatHandle(handle: string): string {
    // Remove @ if present and clean up
    return handle.trim().replace(/^@/, '').toLowerCase()
  }

  async function handleAnalyze() {
    if (!ownAccount.trim()) {
      setError('Please enter your account handle')
      return
    }

    const validCompetitors = competitors.filter(c => c.trim())
    if (validCompetitors.length === 0) {
      setError('Please enter at least one competitor account')
      return
    }

    setAnalyzing(true)
    setError(null)

    const supabase = createClient()

    // Clear existing accounts
    await supabase
      .from('account_analysis')
      .delete()
      .eq('social_project_id', projectId)

    // Insert own account
    await supabase
      .from('account_analysis')
      .insert({
        social_project_id: projectId,
        account_handle: formatHandle(ownAccount),
        account_type: 'own',
        platform: project?.platform || 'instagram',
      })

    // Insert competitor accounts
    for (const comp of validCompetitors) {
      await supabase
        .from('account_analysis')
        .insert({
          social_project_id: projectId,
          account_handle: formatHandle(comp),
          account_type: 'competitor',
          platform: project?.platform || 'instagram',
        })
    }

    // Call analyze API
    const response = await fetch('/api/social/analyze-accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId }),
    })

    if (!response.ok) {
      const data = await response.json()
      setError(data.error || 'Failed to analyze accounts')
      setAnalyzing(false)
      return
    }

    // Redirect to briefs
    router.push(`/dashboard/social/${projectId}/briefs`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/dashboard/social/${projectId}/questionnaire`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{project?.name}</h1>
          <p className="text-muted-foreground">Account Analysis</p>
        </div>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-600 bg-red-50 rounded-lg">
          {error}
        </div>
      )}

      {/* Own Account */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Your Account
          </CardTitle>
          <CardDescription>
            Enter your brand&apos;s account handle so we can analyze your content style.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Field>
            <FieldLabel>Account Handle</FieldLabel>
            <div className="flex items-center gap-2">
              <div className="flex items-center px-3 py-2 bg-muted rounded-l-md border border-r-0">
                <Instagram className="h-4 w-4 mr-1" />
                <span className="text-muted-foreground">@</span>
              </div>
              <Input
                value={ownAccount}
                onChange={(e) => setOwnAccount(e.target.value)}
                placeholder="yourbrand"
                className="rounded-l-none"
                disabled={analyzing}
              />
            </div>
          </Field>
        </CardContent>
      </Card>

      {/* Competitor Accounts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Competitor Accounts
          </CardTitle>
          <CardDescription>
            Add 1-3 competitor accounts to identify content gaps and opportunities.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {competitors.map((comp, index) => (
            <div key={index} className="flex items-center gap-2">
              <div className="flex items-center px-3 py-2 bg-muted rounded-l-md border border-r-0">
                <Instagram className="h-4 w-4 mr-1" />
                <span className="text-muted-foreground">@</span>
              </div>
              <Input
                value={comp}
                onChange={(e) => {
                  const newComps = [...competitors]
                  newComps[index] = e.target.value
                  setCompetitors(newComps)
                }}
                placeholder={`competitor${index + 1}`}
                className="rounded-l-none flex-1"
                disabled={analyzing}
              />
              {competitors.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setCompetitors(competitors.filter((_, i) => i !== index))}
                  disabled={analyzing}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
          
          {competitors.length < 3 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompetitors([...competitors, ''])}
              disabled={analyzing}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Competitor
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-between">
        <Link href={`/dashboard/social/${projectId}/questionnaire`}>
          <Button variant="outline" disabled={analyzing}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Questionnaire
          </Button>
        </Link>

        <Button onClick={handleAnalyze} disabled={analyzing}>
          {analyzing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Analyzing Accounts...
            </>
          ) : (
            <>
              Analyze & Generate Briefs
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>

      {analyzing && (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <div>
                <p className="font-medium">Analyzing accounts...</p>
                <p className="text-sm text-muted-foreground">
                  We&apos;re analyzing content patterns, engagement, and identifying opportunities.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
