'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Upload, AlertCircle, CheckCircle2, Camera, Box, RotateCcw, Package, Search, Sparkles } from 'lucide-react'

const VIEW_TYPES = [
  { value: 'front', label: 'Front View', icon: Camera, description: 'Main front-facing product shot' },
  { value: 'back', label: 'Back View', icon: RotateCcw, description: 'Back side of the product' },
  { value: 'side', label: 'Side View', icon: Box, description: 'Left or right side angle' },
  { value: 'top', label: 'Top View', icon: Box, description: 'View from above' },
  { value: 'bottom', label: 'Bottom View', icon: Box, description: 'View from below' },
  { value: 'package', label: 'Packaging', icon: Package, description: 'Product packaging or box' },
  { value: 'detail', label: 'Detail/Close-up', icon: Search, description: 'Close-up of textures, materials, or features' },
  { value: 'lifestyle', label: 'Lifestyle/In-use', icon: Sparkles, description: 'Product being used or in context' },
  { value: 'contents', label: 'Contents/Accessories', icon: Box, description: 'What\'s included in the box' },
  { value: 'other', label: 'Other', icon: Camera, description: 'Any other angle or view' },
]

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
  const [selectedViewType, setSelectedViewType] = useState<string>('front')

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
      let uploaded = 0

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

        // Save to database with view type
        await supabase.from('product_photos').insert({
          project_id: projectId,
          blob_pathname: pathname,
          original_filename: file.name,
          view_type: selectedViewType,
        })

        uploaded++
        setProgress(Math.round((uploaded / validFiles.length) * 100))
      }

      // Update project status if still in draft
      await supabase
        .from('projects')
        .update({ status: 'uploading', updated_at: new Date().toISOString() })
        .eq('id', projectId)
        .eq('status', 'draft')

      const viewLabel = VIEW_TYPES.find(v => v.value === selectedViewType)?.label || selectedViewType
      setSuccess(`Successfully uploaded ${uploaded} ${viewLabel} photo${uploaded > 1 ? 's' : ''}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }, [projectId, router, selectedViewType])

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

  const selectedView = VIEW_TYPES.find(v => v.value === selectedViewType)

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

      {/* View Type Selection */}
      <div className="space-y-2">
        <label className="text-sm font-medium">Select Photo View Type</label>
        <Select value={selectedViewType} onValueChange={setSelectedViewType}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select view type" />
          </SelectTrigger>
          <SelectContent>
            {VIEW_TYPES.map((view) => {
              const Icon = view.icon
              return (
                <SelectItem key={view.value} value={view.value}>
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{view.label}</span>
                  </div>
                </SelectItem>
              )
            })}
          </SelectContent>
        </Select>
        {selectedView && (
          <p className="text-xs text-muted-foreground">{selectedView.description}</p>
        )}
      </div>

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
          {selectedView && (
            <div className="flex items-center gap-2 mb-2 px-3 py-1 bg-primary/10 rounded-full">
              <selectedView.icon className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">{selectedView.label}</span>
            </div>
          )}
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
            <span>Uploading {selectedView?.label || 'photos'}...</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} />
        </div>
      )}

      {/* View Type Quick Guide */}
      <div className="border rounded-lg p-4 bg-muted/30">
        <h4 className="text-sm font-medium mb-3">Recommended Photos to Upload</h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {VIEW_TYPES.slice(0, 6).map((view) => {
            const Icon = view.icon
            return (
              <Button
                key={view.value}
                variant={selectedViewType === view.value ? 'default' : 'outline'}
                size="sm"
                className="justify-start h-auto py-2"
                onClick={() => setSelectedViewType(view.value)}
              >
                <Icon className="h-3 w-3 mr-2" />
                {view.label}
              </Button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
