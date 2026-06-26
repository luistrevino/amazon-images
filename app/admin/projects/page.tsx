import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Eye } from 'lucide-react'

const STATUS_COLORS: Record<string, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  draft: 'secondary',
  scraped: 'outline',
  analyzed: 'outline',
  briefs_ready: 'default',
  images_ready: 'default',
  completed: 'default',
}

export default async function AdminProjectsPage() {
  const supabase = await createClient()

  const { data: projects, error } = await supabase
    .from('projects')
    .select(`
      *,
      profiles (full_name),
      image_slots (id, approved, generated_image_url)
    `)
    .order('created_at', { ascending: false })
  
  console.log('[v0] Admin projects query:', { count: projects?.length, error })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Projects</h1>
        <p className="text-muted-foreground">View all user projects and their status</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Projects</CardTitle>
          <CardDescription>{projects?.length || 0} total projects</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>User</TableHead>
                <TableHead>ASIN</TableHead>
                <TableHead>Marketplace</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Images</TableHead>
                <TableHead>Created</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(!projects || projects.length === 0) && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    No projects found
                  </TableCell>
                </TableRow>
              )}
              {projects?.map(project => {
                const slots = project.image_slots as { id: string; approved: boolean; generated_image_url: string | null }[] || []
                const generatedCount = slots.filter(s => s.generated_image_url).length
                
                return (
                  <TableRow key={project.id}>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {project.product_name}
                    </TableCell>
                    <TableCell>
                      {(project.profiles as { full_name?: string })?.full_name || 'Unknown'}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{project.main_asin}</TableCell>
                    <TableCell>{project.marketplace}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_COLORS[project.status] || 'secondary'}>
                        {project.status.replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>{generatedCount}/7</TableCell>
                    <TableCell>
                      {new Date(project.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Link href={`/dashboard/projects/${project.id}`}>
                        <Button variant="ghost" size="icon">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
