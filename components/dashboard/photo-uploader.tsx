'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { Upload, AlertCircle, CheckCircle2 } from 'lucide-react'

interface PhotoUploaderProps {
  projectId: string
}

export function PhotoUploader({ projectId }: PhotoUploaderProps) {
  const router = useRouter()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)

  const handleUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return

    setError(null)
    setSuccess(null)
    setUploading(true)
    setProgress(0)

    const validFiles = Array.from(files).filter(file => {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp']
      const maxSize = 10 * 1024 * 1024 // 10MB
      return validTypes.includes(file.type) && file.size <= maxSize
    })

    if (validFiles.length === 0) {
      setError('No valid files. Please upload JPG, PNG, or WebP images under 10MB.')
      setUploading(false)
      return
    }

    if (validFiles.length > 10) {
      setError('Maximum 10 photos allowed per upload.')
      setUploading(false)
      return
    }

    try {
      const supabase = createClient()

      // If the project has no photos yet, the first uploaded photo becomes the
      // primary reference automatically (the user can change it afterwards).
      const { count: existingCount } = await supabase
        .from('product_photos')
        .select('*', { count: 'exact', head: true })
        .eq('project_id', projectId)

      let uploaded = 0
      let hasPrimary = (existingCount || 0) > 0

      for (const file of validFiles) {
        const formData = new FormData()
        formData.append('file', file)
        formData.append('projectId', projectId)

        const response = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || 'Upload failed')
        }

        const { pathname } = await response.json()

        // Save to database. No manual view classification — the AI analyzes the
        // photos later. The very first photo is marked as primary by default.
        await supabase.from('product_photos').insert({
          project_id: projectId,
          blob_pathname: pathname,
          original_filename: file.name,
          is_primary: !hasPrimary,
        })
        hasPrimary = true

        uploaded++
        setProgress(Math.round((uploaded / validFiles.length) * 100))
      }

      // Update project status if still in draft
      await supabase
        .from('projects')
        .update({ status: 'uploading', updated_at: new Date().toISOString() })
        .eq('id', projectId)
        .eq('status', 'draft')

      setSuccess(`Successfully uploaded ${uploaded} photo${uploaded > 1 ? 's' : ''}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }, [projectId, router])

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    handleUpload(e.dataTransfer.files)
  }, [handleUpload])

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      {/* Upload Area */}
      <label
        className={`relative flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${
          dragActive
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-muted/50'
        } ${uploading ? 'pointer-events-none opacity-50' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <Upload className={`w-10 h-10 mb-3 ${dragActive ? 'text-primary' : 'text-muted-foreground'}`} />
          <p className="mb-2 text-sm text-foreground">
            <span className="font-semibold">Click to upload</span> or drag and drop
          </p>
          <p className="text-xs text-muted-foreground">
            JPG, PNG, or WebP (max 10MB each, up to 10 files)
          </p>
        </div>
        <input
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => handleUpload(e.target.files)}
          disabled={uploading}
        />
      </label>

      {uploading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>Uploading photos...</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} />
        </div>
      )}

      {/* Guidance */}
      <div className="border rounded-lg p-4 bg-muted/30 text-sm text-muted-foreground space-y-1">
        <p className="font-medium text-foreground">Upload all the photos you have</p>
        <p>
          You don&apos;t need to label them — our AI figures out what each photo shows.
          Just upload everything you&apos;ve got: the product, the packaging, it being used,
          and any close-up / zoom shots of textures or details.
        </p>
        <p>
          After uploading, mark which photo is your <strong>main</strong> one, and optionally
          add a note to any photo (e.g. &quot;this is the product in use&quot;).
        </p>
      </div>
    </div>
  )
}
