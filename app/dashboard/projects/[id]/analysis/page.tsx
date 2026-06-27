import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, ArrowRight, Search, Heart, ThumbsDown, Lightbulb, Target, Star, MessageSquare } from 'lucide-react'
import { AnalyzeButton } from '@/components/dashboard/analyze-button'
import type { AmazonData, Insights, InsightItem } from '@/lib/types'

interface TopFeature {
  feature: string
  type: 'positive' | 'solves_negative'
  description: string
  source: string
  visual_recommendation: string
}

interface AnalysisPageProps {
  params: Promise<{ id: string }>
}

export default async function AnalysisPage({ params }: AnalysisPageProps) {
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

  const { data: amazonData } = await supabase
    .from('amazon_data')
    .select('*')
    .eq('project_id', id)

  const { data: insights } = await supabase
    .from('insights')
    .select('*')
    .eq('project_id', id)
    .single()

  // Identify own product vs competitors by the is_competitor flag (works whether
  // or not the project has an ASIN — G1).
  const mainProduct = amazonData?.find(d => !d.is_competitor)
  const competitors = amazonData?.filter(d => d.is_competitor) || []
  const totalReviews = amazonData?.reduce((acc, d) => acc + (d.reviews?.length || 0), 0) || 0

  // For products without an ASIN, the seller's own text stands in for scraped data.
  const hasOwnText = Boolean(project.product_summary || project.product_description)
  const hasScraped = Boolean(amazonData && amazonData.length > 0)
  const hasInsights = insights !== null

  return (
    <div className="max-w-5xl mx-auto">
      {/* Back Button */}
      <Button variant="ghost" asChild className="mb-6">
        <Link href={`/dashboard/projects/${id}`}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Project
        </Link>
      </Button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Competitive Analysis</h1>
          <p className="text-muted-foreground">
            Scrape Amazon data and generate customer insights with AI
          </p>
        </div>
      </div>

      {/* Analysis Action */}
      {!hasInsights && !hasScraped && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="w-5 h-5" />
              Start Analysis
            </CardTitle>
            <CardDescription>
              Scrape product data and reviews from Amazon, then analyze with AI to understand customer sentiment.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm font-medium mb-2">{"What we'll analyze:"}</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>
                    Your product:{' '}
                    {project.main_asin
                      ? <span className="font-mono">{project.main_asin}</span>
                      : <span>{project.product_summary || 'Provided details'}</span>}
                  </li>
                  {project.competitor_asins?.length > 0 && (
                    <li>
                      Competitors: {project.competitor_asins.map((asin: string) => (
                        <span key={asin} className="font-mono ml-1">{asin}</span>
                      ))}
                    </li>
                  )}
                  <li>Up to 1000 reviews per product</li>
                </ul>
              </div>
              <AnalyzeButton projectId={id} />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Product Data */}
      {(hasScraped || hasInsights) && (
        <div className="space-y-8">
          {/* Main Product */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <Badge className="mb-2">Your Product</Badge>
                  <CardTitle className="text-lg">
                    {mainProduct?.product_title || project.product_summary || project.name}
                  </CardTitle>
                  <CardDescription className={mainProduct?.asin ? 'font-mono' : ''}>
                    {mainProduct?.asin ? `ASIN: ${mainProduct.asin}` : 'Not listed on Amazon yet'}
                  </CardDescription>
                </div>
                <div className="text-right">
                  {mainProduct?.rating && (
                    <div className="text-lg font-semibold">{mainProduct.rating} stars</div>
                  )}
                  {mainProduct?.review_count && (
                    <div className="text-sm text-muted-foreground">{mainProduct.review_count.toLocaleString()} reviews</div>
                  )}
                </div>
              </div>
            </CardHeader>
            {mainProduct?.bullet_points && mainProduct.bullet_points.length > 0 ? (
              <CardContent>
                <p className="text-sm font-medium mb-2">Key Features:</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  {(mainProduct.bullet_points as string[]).slice(0, 5).map((point, i) => (
                    <li key={i}>{point}</li>
                  ))}
                </ul>
              </CardContent>
            ) : project.product_description ? (
              <CardContent>
                <p className="text-sm font-medium mb-2">Description:</p>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{project.product_description}</p>
              </CardContent>
            ) : null}
          </Card>

          {/* Competitors */}
          {competitors.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-4">Competitors ({competitors.length})</h2>
              <div className="grid gap-4">
                {competitors.map((comp: AmazonData) => (
                  <Card key={comp.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium line-clamp-1">{comp.product_title}</p>
                          <p className="text-sm text-muted-foreground font-mono">ASIN: {comp.asin}</p>
                        </div>
                        <div className="text-right text-sm">
                          {comp.rating && <span>{comp.rating} stars</span>}
                          {comp.review_count && (
                            <span className="text-muted-foreground ml-2">({comp.review_count.toLocaleString()})</span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* AI Insights */}
          {hasInsights && insights && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">AI-Generated Insights</h2>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MessageSquare className="w-4 h-4" />
                  {(insights as Insights & { reviews_analyzed?: number }).reviews_analyzed || totalReviews || 0} reviews analyzed
                </div>
              </div>
              
              {/* Top 3 Features - Most Important */}
              {(insights as Insights & { top_3_features?: TopFeature[] }).top_3_features && 
               (insights as Insights & { top_3_features?: TopFeature[] }).top_3_features!.length > 0 && (
                <Card className="mb-6 border-primary/20 bg-primary/5">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Star className="w-4 h-4 text-primary" />
                      </div>
                      Top 3 Features to Highlight
                    </CardTitle>
                    <CardDescription>
                      The most impactful features based on customer feedback
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {(insights as Insights & { top_3_features?: TopFeature[] }).top_3_features!.map((feature, i) => (
                        <div key={i} className="p-4 bg-background rounded-lg border">
                          <div className="flex items-start gap-3">
                            <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
                              {i + 1}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="font-semibold">{feature.feature}</p>
                                <Badge variant={feature.type === 'positive' ? 'default' : 'secondary'} className="text-xs">
                                  {feature.type === 'positive' ? 'Customer Favorite' : 'Solves Pain Point'}
                                </Badge>
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">{feature.description}</p>
                              <div className="text-xs bg-muted p-2 rounded">
                                <span className="font-medium">Visual Tip:</span> {feature.visual_recommendation}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              
              <div className="grid sm:grid-cols-2 gap-6">
                <InsightCard 
                  title="What Customers Love" 
                  icon={Heart}
                  items={insights.loves as InsightItem[]}
                  color="text-green-600"
                  bgColor="bg-green-50"
                />
                <InsightCard 
                  title="Pain Points" 
                  icon={ThumbsDown}
                  items={insights.hates as InsightItem[]}
                  color="text-red-600"
                  bgColor="bg-red-50"
                />
                <InsightCard 
                  title="Customer Desires" 
                  icon={Lightbulb}
                  items={insights.desires as InsightItem[]}
                  color="text-amber-600"
                  bgColor="bg-amber-50"
                />
                <InsightCard 
                  title="Opportunities" 
                  icon={Target}
                  items={insights.opportunities as InsightItem[]}
                  color="text-primary"
                  bgColor="bg-primary/5"
                />
              </div>
            </div>
          )}

          {/* Generate Insights Button */}
          {(hasScraped || hasOwnText) && !hasInsights && (
            <Card>
              <CardHeader>
                <CardTitle>Generate AI Insights</CardTitle>
                <CardDescription>
                  Analyze {totalReviews} reviews with GPT-4o to extract actionable insights.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AnalyzeButton projectId={id} step="insights" />
              </CardContent>
            </Card>
          )}

          {/* Continue Button */}
          {hasInsights && (
            <div className="flex justify-end pt-4">
              <Button asChild>
                <Link href={`/dashboard/projects/${id}/features`}>
                  Continue to Features
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function InsightCard({ 
  title, 
  icon: Icon, 
  items, 
  color, 
  bgColor 
}: { 
  title: string
  icon: React.ElementType
  items: InsightItem[]
  color: string
  bgColor: string
}) {
  if (!items || items.length === 0) return null
  
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className={`flex items-center gap-2 text-base ${color}`}>
          <div className={`w-8 h-8 rounded-lg ${bgColor} flex items-center justify-center`}>
            <Icon className="w-4 h-4" />
          </div>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {items.slice(0, 5).map((item, i) => (
            <li key={i} className="text-sm">
              <p className="font-medium">{item.title}</p>
              <p className="text-muted-foreground">{item.description}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
