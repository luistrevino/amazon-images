'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { ArrowLeft, ArrowRight, Loader2, Lightbulb, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { BRAND_QUESTIONS } from '@/lib/types'
import type { SocialProject, BrandQuestionnaire } from '@/lib/types'

export default function QuestionnairePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params)
  const router = useRouter()
  
  const [project, setProject] = useState<SocialProject | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({
    unique_positioning: '',
    main_objections: '',
    emotional_triggers: '',
    proof_points: '',
    content_gaps: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadData()
  }, [projectId])

  async function loadData() {
    const supabase = createClient()
    
    // Load project
    const { data: projectData } = await supabase
      .from('social_projects')
      .select('*')
      .eq('id', projectId)
      .single()
    
    setProject(projectData)

    // Load existing questionnaire if any
    const { data: questionnaireData } = await supabase
      .from('brand_questionnaire')
      .select('*')
      .eq('social_project_id', projectId)
      .single()

    if (questionnaireData) {
      setAnswers({
        unique_positioning: questionnaireData.unique_positioning || '',
        main_objections: questionnaireData.main_objections || '',
        emotional_triggers: questionnaireData.emotional_triggers || '',
        proof_points: questionnaireData.proof_points || '',
        content_gaps: questionnaireData.content_gaps || '',
      })
    }

    setLoading(false)
  }

  async function saveProgress() {
    const supabase = createClient()
    
    await supabase
      .from('brand_questionnaire')
      .upsert({
        social_project_id: projectId,
        ...answers,
      }, { onConflict: 'social_project_id' })
  }

  async function handleNext() {
    setSaving(true)
    await saveProgress()
    setSaving(false)

    if (currentQuestion < BRAND_QUESTIONS.length - 1) {
      setCurrentQuestion(currentQuestion + 1)
    }
  }

  async function handlePrevious() {
    setSaving(true)
    await saveProgress()
    setSaving(false)

    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1)
    }
  }

  async function handleComplete() {
    setSaving(true)
    await saveProgress()

    // Update project status
    const supabase = createClient()
    await supabase
      .from('social_projects')
      .update({ status: 'analyzing' })
      .eq('id', projectId)

    // Redirect to account setup
    router.push(`/dashboard/social/${projectId}/accounts`)
  }

  const currentQ = BRAND_QUESTIONS[currentQuestion]
  const progress = ((currentQuestion + 1) / BRAND_QUESTIONS.length) * 100
  const currentAnswer = answers[currentQ.key as keyof typeof answers] || ''
  const isLastQuestion = currentQuestion === BRAND_QUESTIONS.length - 1
  const allAnswered = Object.values(answers).every(a => a.trim().length > 0)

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
        <Link href="/dashboard/social">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{project?.name}</h1>
          <p className="text-muted-foreground">Brand Questionnaire</p>
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Question {currentQuestion + 1} of {BRAND_QUESTIONS.length}</span>
          <span className="font-medium">{Math.round(progress)}% complete</span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Question Card */}
      <Card className="border-2">
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Lightbulb className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg leading-relaxed">{currentQ.question}</CardTitle>
              <CardDescription className="mt-2">
                Take your time. Thoughtful answers lead to better content.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={currentAnswer}
            onChange={(e) => setAnswers({ ...answers, [currentQ.key]: e.target.value })}
            placeholder={currentQ.placeholder}
            className="min-h-[150px] text-base"
            disabled={saving}
          />
          
          <p className="text-xs text-muted-foreground">
            Hint: {currentQ.placeholder}
          </p>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={currentQuestion === 0 || saving}
        >
          <ChevronLeft className="mr-2 h-4 w-4" />
          Previous
        </Button>

        <div className="flex gap-1">
          {BRAND_QUESTIONS.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                saveProgress()
                setCurrentQuestion(i)
              }}
              className={`w-2 h-2 rounded-full transition-colors ${
                i === currentQuestion
                  ? 'bg-primary'
                  : answers[BRAND_QUESTIONS[i].key as keyof typeof answers]?.trim()
                    ? 'bg-primary/50'
                    : 'bg-muted'
              }`}
            />
          ))}
        </div>

        {isLastQuestion ? (
          <Button onClick={handleComplete} disabled={!allAnswered || saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                Continue to Accounts
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        ) : (
          <Button onClick={handleNext} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                Next
                <ChevronRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        )}
      </div>

      {/* Skip option */}
      {!allAnswered && (
        <p className="text-center text-sm text-muted-foreground">
          Answer all questions to continue, or{' '}
          <button
            onClick={handleComplete}
            className="text-primary hover:underline"
            disabled={saving}
          >
            skip for now
          </button>
        </p>
      )}
    </div>
  )
}
