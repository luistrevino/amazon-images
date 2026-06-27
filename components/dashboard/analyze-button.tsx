'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { Search, Sparkles, AlertCircle } from 'lucide-react'

interface AnalyzeButtonProps {
  projectId: string
  step?: 'scrape' | 'insights'
}

export function AnalyzeButton({ projectId, step = 'scrape' }: AnalyzeButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function handleAnalyze() {
    setLoading(true)
    setError(null)
    setProgress(0)

    try {
      if (step === 'scrape') {
        // Step 1: Scrape Amazon data + classify the uploaded photos with vision.
        // Both are independent, so run them together.
        setStatus('Scraping product data & analyzing photos...')
        setProgress(10)

        const photosPromise = fetch('/api/analyze-photos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId }),
        }).catch(() => null) // photo classification is best-effort, don't block the flow

        const scrapeResponse = await fetch('/api/scrape', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId }),
        })

        if (!scrapeResponse.ok) {
          const data = await scrapeResponse.json()
          throw new Error(data.error || 'Failed to scrape Amazon data')
        }

        await photosPromise

        setProgress(50)
        setStatus('Generating AI insights...')

        // Step 2: Generate AI insights
        const analyzeResponse = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId }),
        })

        if (!analyzeResponse.ok) {
          const data = await analyzeResponse.json()
          throw new Error(data.error || 'Failed to generate insights')
        }

        setProgress(100)
        setStatus('Complete!')
      } else {
        // Only generate insights
        setStatus('Generating AI insights...')
        setProgress(30)

        const analyzeResponse = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId }),
        })

        if (!analyzeResponse.ok) {
          const data = await analyzeResponse.json()
          throw new Error(data.error || 'Failed to generate insights')
        }

        setProgress(100)
        setStatus('Complete!')
      }

      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>{status}</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} />
        </div>
      )}

      <Button 
        onClick={handleAnalyze} 
        disabled={loading}
        size="lg"
        className="w-full sm:w-auto"
      >
        {loading ? (
          <Spinner className="mr-2" />
        ) : step === 'scrape' ? (
          <Search className="w-4 h-4 mr-2" />
        ) : (
          <Sparkles className="w-4 h-4 mr-2" />
        )}
        {loading 
          ? status 
          : step === 'scrape' 
            ? 'Start Analysis' 
            : 'Generate Insights'
        }
      </Button>
    </div>
  )
}
