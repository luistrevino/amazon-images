import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { PhotoUploader } from '@/components/dashboard/photo-uploader'
import { PhotoGrid } from '@/components/dashboard/photo-grid'

interface UploadPageProps {
  params: Promise<{ id: string }>
}

export default async function UploadPage({ params }: UploadPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single()

  if (!project) {
    notFound()
  }

  const { data: photos } = await supabase
    .from('product_photos')
    .select('*')
    .eq('project_id', id)
    .order('created_at', { ascending: false })

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back Button */}
      <Button variant="ghost" asChild className="mb-6">
        <Link href={`/dashboard/projects/${id}`}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Project
        </Link>
      </Button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Upload Product Photos</h1>
          <p className="text-muted-foreground">
            Add your real product photos. These will be used as reference for AI image generation.
          </p>
        </div>
      </div>

      {/* Upload Area */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Upload Photos</CardTitle>
          <CardDescription>
            Drag and drop or click to upload. Supports JPG, PNG, WebP. Max 10MB per file.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PhotoUploader projectId={id} />
        </CardContent>
      </Card>

      {/* Uploaded Photos */}
      {photos && photos.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Uploaded Photos ({photos.length})</CardTitle>
            <CardDescription>
              Mark one photo as your main reference, add an optional note, or hover to remove.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PhotoGrid photos={photos} projectId={id} />
          </CardContent>
        </Card>
      )}

      {/* Continue Button */}
      <div className="flex justify-end">
        <Button asChild disabled={!photos || photos.length === 0}>
          <Link href={`/dashboard/projects/${id}/analysis`}>
            Continue to Analysis
            <ArrowRight className="w-4 h-4 ml-2" />
          </Link>
        </Button>
      </div>
    </div>
  )
}
