'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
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
import { X, Loader2 } from 'lucide-react'
import type { ProductPhoto } from '@/lib/types'

const VIEW_TYPE_LABELS: Record<string, string> = {
  front: 'Front',
  back: 'Back',
  side: 'Side',
  top: 'Top',
  bottom: 'Bottom',
  package: 'Package',
  detail: 'Detail',
  lifestyle: 'Lifestyle',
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

  async function handleDelete() {
    if (!deleteId) return
    
    setDeleting(true)
    const supabase = createClient()
    
    const photo = photos.find(p => p.id === deleteId)
    if (photo) {
      // Delete from blob storage
      await fetch('/api/delete', {
        method: 'DELETE',
        body: JSON.stringify({ pathname: photo.blob_pathname }),
      })
      
      // Delete from database
      await supabase
        .from('product_photos')
        .delete()
        .eq('id', deleteId)
    }

    setDeleteId(null)
    setDeleting(false)
    router.refresh()
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {photos.map((photo) => (
          <div 
            key={photo.id} 
            className="relative group aspect-square rounded-lg overflow-hidden bg-muted"
          >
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
            <div className="absolute top-2 left-2">
              {photo.view_type && (
                <Badge variant="secondary" className="bg-black/60 text-white text-xs">
                  {VIEW_TYPE_LABELS[photo.view_type] || photo.view_type}
                </Badge>
              )}
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/70 to-transparent">
              <p className="text-xs text-white truncate">
                {photo.original_filename}
              </p>
            </div>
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
