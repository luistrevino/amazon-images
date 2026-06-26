import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, FolderKanban, CreditCard, ImageIcon, TrendingUp, DollarSign } from 'lucide-react'

export default async function AdminDashboard() {
  const supabase = await createClient()

  // Get stats
  const { count: usersCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })

  const { count: projectsCount } = await supabase
    .from('projects')
    .select('*', { count: 'exact', head: true })

  const { count: imagesCount } = await supabase
    .from('image_slots')
    .select('*', { count: 'exact', head: true })
    .not('generated_image_url', 'is', null)

  const { data: revenueData } = await supabase
    .from('purchases')
    .select('amount_paid')

  const totalRevenue = revenueData?.reduce((sum, p) => sum + (p.amount_paid || 0), 0) || 0

  const { data: recentProjects } = await supabase
    .from('projects')
    .select(`
      *,
      profiles:user_id (full_name, email)
    `)
    .order('created_at', { ascending: false })
    .limit(5)

  const { data: recentPurchases } = await supabase
    .from('purchases')
    .select(`
      *,
      profiles:user_id (full_name, email)
    `)
    .order('created_at', { ascending: false })
    .limit(5)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
        <p className="text-muted-foreground">Overview of your ListingAI platform</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usersCount || 0}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{projectsCount || 0}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Images Generated</CardTitle>
            <ImageIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{imagesCount || 0}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${(totalRevenue / 100).toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Projects</CardTitle>
            <CardDescription>Latest projects created by users</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentProjects?.map(project => (
                <div key={project.id} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{project.product_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(project.profiles as { full_name?: string; email?: string })?.full_name || (project.profiles as { email?: string })?.email}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm capitalize">{project.status}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(project.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
              {(!recentProjects || recentProjects.length === 0) && (
                <p className="text-muted-foreground text-center py-4">No projects yet</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Purchases</CardTitle>
            <CardDescription>Latest credit purchases</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentPurchases?.map(purchase => (
                <div key={purchase.id} className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{purchase.package_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(purchase.profiles as { full_name?: string; email?: string })?.full_name || (purchase.profiles as { email?: string })?.email}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">${(purchase.amount_paid / 100).toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground">
                      +{purchase.credits_purchased} credits
                    </p>
                  </div>
                </div>
              ))}
              {(!recentPurchases || recentPurchases.length === 0) && (
                <p className="text-muted-foreground text-center py-4">No purchases yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
