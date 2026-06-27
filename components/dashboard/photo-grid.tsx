'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { X, Loader2, Star } from 'lucide-react'
import type { ProductPhoto } from '@/lib/types'

// Human-readable labels for the AI-inferred classification.
const AI_CLASS_LABELS: Record<string, string> = {
  product: 'Product',
  primary_packaging: 'Primary packaging',
  secondary_packaging: 'Secondary packaging',
  tertiary_packaging: 'Tertiary packaging',
  display: 'Display',
  in_use: 'In use',
  detail: 'Detail',
  contents: 'Contents',
  other: 'Other',
}

interface PhotoGridProps {
  photos: ProductPhoto[]
  projectId: string
}

export function PhotoGrid({ photos, projectId }: PhotoGridProps) {
  const router = useRouter()
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>(
    () => Object.fromEntries(photos.map(p => [p.id, p.user_note || '']))
  )

  async function handleDelete() {
    if (!deleteId) return

    setDeleting(true)
    const supabase = createClient()

    const photo = photos.find(p => p.id === deleteId)
    if (photo) {
      await fetch('/api/delete', {
        method: 'DELETE',
        body: JSON.stringify({ pathname: photo.blob_pathname }),
      })

      await supabase
        .from('product_photos')
        .delete()
        .eq('id', deleteId)

      // If we deleted the primary photo, promote another one.
      if (photo.is_primary) {
        const next = photos.find(p => p.id !== deleteId)
        if (next) {
          await supabase.from('product_photos').update({ is_primary: true }).eq('id', next.id)
        }
      }
    }

    setDeleteId(null)
    setDeleting(false)
    router.refresh()
  }

  async function setPrimary(photoId: string) {
    setBusyId(photoId)
    const supabase = createClient()
    // Clear the current primary, then set the new one.
    await supabase.from('product_photos').update({ is_primary: false }).eq('project_id', projectId)
    await supabase.from('product_photos').update({ is_primary: true }).eq('id', photoId)
    setBusyId(null)
    router.refresh()
  }

  async function saveNote(photoId: string) {
    const supabase = createClient()
    await supabase
      .from('product_photos')
      .update({ user_note: notes[photoId] || null })
      .eq('id', photoId)
    router.refresh()
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {photos.map((photo) => (
          <div key={photo.id} className="space-y-2">
            <div className="relative group aspect-square rounded-lg overflow-hidden bg-muted">
              <img
                src={`/api/file?pathname=${encodeURIComponent(photo.blob_pathname)}`}
                alt={photo.original_filename || 'Product photo'}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Button
                  variant="destructive"
                  size="icon"
                  onClick={() => setDeleteId(photo.id)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Primary badge / toggle */}
              <button
                type="button"
                onClick={() => !photo.is_primary && setPrimary(photo.id)}
                disabled={busyId === photo.id}
                className={`absolute top-2 left-2 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium transition-colors ${
                  photo.is_primary
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-black/60 text-white hover:bg-black/80'
                }`}
                title={photo.is_primary ? 'Main photo' : 'Set as main photo'}
              >
                {busyId === photo.id
                  ? <Loader2 className="w-3 h-3 animate-spin" />
                  : <Star className={`w-3 h-3 ${photo.is_primary ? 'fill-current' : ''}`} />}
                {photo.is_primary ? 'Main' : 'Set main'}
              </button>

              {/* AI classification badge */}
              {photo.ai_classification && (
                <div className="absolute top-2 right-2">
                  <Badge variant="secondary" className="bg-black/60 text-white text-xs">
                    {AI_CLASS_LABELS[photo.ai_classification] || photo.ai_classification}
                  </Badge>
                </div>
              )}
            </div>

            {/* Optional note */}
            <Input
              value={notes[photo.id] ?? ''}
              onChange={(e) => setNotes({ ...notes, [photo.id]: e.target.value })}
              onBlur={() => saveNote(photo.id)}
              placeholder="Add a note (optional)"
              className="h-8 text-xs"
            />
          </div>
        ))}
      </div>

      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Photo?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this photo. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
