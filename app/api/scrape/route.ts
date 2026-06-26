import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const SCRAPINGDOG_API_KEY = process.env.SCRAPINGDOG_API_KEY

// The marketplace codes stored in the project already match what Scrapingdog expects
// Project stores: 'com', 'co.uk', 'de', etc. which is exactly the domain TLD Scrapingdog needs

interface ScrapeRequest {
  projectId: string
}

// Helper to parse review count from various formats like "(336)", "336 ratings", "336", etc.
function parseReviewCount(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    // Remove parentheses, commas, and non-numeric characters except digits
    const cleaned = value.replace(/[(),]/g, '').replace(/[^\d]/g, ' ').trim().split(' ')[0]
    const parsed = parseInt(cleaned, 10)
    return isNaN(parsed) ? 0 : parsed
  }
  return 0
}

// Helper to parse rating from various formats
function parseRating(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    // Extract first number from strings like "4.5 out of 5 stars"
    const match = value.match(/[\d.]+/)
    if (match) {
      const parsed = parseFloat(match[0])
      return isNaN(parsed) ? null : parsed
    }
  }
  return null
}

const MAX_REVIEWS = 1000  // Maximum reviews to fetch per product
const REVIEWS_PER_PAGE = 10  // Scrapingdog returns ~10 reviews per page

async function scrapeProduct(asin: string, domain: string) {
  // Clean the ASIN - remove any whitespace or invalid characters
  const cleanAsin = asin.trim().toUpperCase()
  
  console.log('[v0] Scraping product - ASIN:', cleanAsin, 'Domain:', domain)
  
  // Fetch product data
  const productUrl = `https://api.scrapingdog.com/amazon/product?api_key=${SCRAPINGDOG_API_KEY}&asin=${cleanAsin}&domain=${domain}`
  console.log('[v0] Product URL (without key):', productUrl.replace(SCRAPINGDOG_API_KEY!, '***'))
  
  const productResponse = await fetch(productUrl)
  const responseText = await productResponse.text()
  
  console.log('[v0] Product response status:', productResponse.status)
  
  if (!productResponse.ok) {
    console.error('[v0] Scrapingdog product API error:', productResponse.status, responseText)
    
    // Try alternative endpoint format if 404
    if (productResponse.status === 404) {
      console.log('[v0] Trying alternative scrape approach...')
      // Some ASINs may need the full amazon URL approach
      const altUrl = `https://api.scrapingdog.com/scrape?api_key=${SCRAPINGDOG_API_KEY}&url=https://www.amazon.${domain}/dp/${cleanAsin}&dynamic=false`
      const altResponse = await fetch(altUrl)
      if (altResponse.ok) {
        console.log('[v0] Alternative scrape succeeded')
        // This returns HTML, so we'd need to parse it - for now just log
      }
    }
    
    return { product: null, reviews: [], reviewsFetched: 0, error: responseText }
  }

  let productData
  try {
    productData = JSON.parse(responseText)
    console.log('[v0] Product data received - Title:', productData.title || productData.product_title || 'N/A')
  } catch (e) {
    console.error('[v0] Failed to parse product JSON:', e)
    return { product: null, reviews: [], reviewsFetched: 0, error: 'Invalid JSON response' }
  }

  // Check if the response indicates product not found
  if (productData.success === false || productData.message?.includes('Not Found')) {
    console.error('[v0] Product not found in response:', productData)
    return { product: null, reviews: [], reviewsFetched: 0, error: productData.message }
  }

  // Fetch reviews with pagination - up to MAX_REVIEWS
  const allReviews: unknown[] = []
  const maxPages = Math.ceil(MAX_REVIEWS / REVIEWS_PER_PAGE)
  
  console.log('[v0] Fetching reviews with pagination (max:', MAX_REVIEWS, ')')
  
  for (let page = 1; page <= maxPages; page++) {
    const reviewsUrl = `https://api.scrapingdog.com/amazon/reviews?api_key=${SCRAPINGDOG_API_KEY}&asin=${cleanAsin}&domain=${domain}&page=${page}`
    
    try {
      const reviewsResponse = await fetch(reviewsUrl)
      
      if (!reviewsResponse.ok) {
        console.log('[v0] Reviews page', page, 'failed with status:', reviewsResponse.status)
        break // Stop fetching if we get an error
      }
      
      const reviewsData = await reviewsResponse.json()
      const pageReviews = reviewsData.reviews || []
      
      if (pageReviews.length === 0) {
        console.log('[v0] No more reviews at page', page)
        break // No more reviews available
      }
      
      allReviews.push(...pageReviews)
      console.log('[v0] Page', page, '- fetched', pageReviews.length, 'reviews. Total:', allReviews.length)
      
      // Stop if we've reached the limit
      if (allReviews.length >= MAX_REVIEWS) {
        console.log('[v0] Reached max reviews limit')
        break
      }
      
      // Small delay to avoid rate limiting
      if (page < maxPages && pageReviews.length > 0) {
        await new Promise(resolve => setTimeout(resolve, 200))
      }
    } catch (e) {
      console.error('[v0] Error fetching reviews page', page, ':', e)
      break
    }
  }
  
  // Trim to max if we somehow got more
  const finalReviews = allReviews.slice(0, MAX_REVIEWS)
  console.log('[v0] Total reviews fetched:', finalReviews.length)

  return { product: productData, reviews: finalReviews, reviewsFetched: finalReviews.length }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { projectId }: ScrapeRequest = await request.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Missing project ID' }, { status: 400 })
    }

    // Get project details
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single()

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (!SCRAPINGDOG_API_KEY) {
      return NextResponse.json({ error: 'Scrapingdog API key not configured' }, { status: 500 })
    }

    // Use marketplace directly - it's already in the format Scrapingdog expects (com, co.uk, de, etc.)
    const domain = project.marketplace || 'com'
    console.log('[v0] Scraping for marketplace domain:', domain)
    const results = []

    // Scrape main product
    const mainAsin = project.main_asin
    const mainData = await scrapeProduct(mainAsin, domain)
    
    if (mainData.product) {
      const { error: insertError } = await supabase
        .from('amazon_data')
        .upsert({
          project_id: projectId,
          asin: mainAsin,
          marketplace: project.marketplace,
          is_competitor: false,
          product_title: mainData.product.title || mainData.product.product_title || null,
          product_description: mainData.product.description || mainData.product.product_description || null,
          bullet_points: mainData.product.features || mainData.product.feature_bullets || [],
          price: mainData.product.price?.toString()?.replace(/[^\d.,]/g, '') || null,
          rating: parseRating(mainData.product.rating),
          review_count: parseReviewCount(mainData.product.reviews_count || mainData.product.total_reviews || mainData.product.ratings_total),
          reviews: mainData.reviews,
          raw_data: mainData,
        }, { onConflict: 'project_id,asin' })

      if (insertError) {
        console.error('[v0] Error inserting main product data:', insertError)
      } else {
        results.push({ 
          asin: mainAsin, 
          success: true, 
          reviewCount: mainData.reviews.length,
          reviewsFetched: mainData.reviewsFetched 
        })
      }
    }

    // Scrape competitor products
    const competitorAsins = project.competitor_asins || []
    for (const asin of competitorAsins) {
      const compData = await scrapeProduct(asin, domain)
      
      if (compData.product) {
        const { error: insertError } = await supabase
          .from('amazon_data')
          .upsert({
            project_id: projectId,
            asin: asin,
            marketplace: project.marketplace,
            is_competitor: true,
            product_title: compData.product.title || compData.product.product_title || null,
            product_description: compData.product.description || compData.product.product_description || null,
            bullet_points: compData.product.features || compData.product.feature_bullets || [],
            price: compData.product.price?.toString()?.replace(/[^\d.,]/g, '') || null,
            rating: parseRating(compData.product.rating),
            review_count: parseReviewCount(compData.product.reviews_count || compData.product.total_reviews || compData.product.ratings_total),
            reviews: compData.reviews,
            raw_data: compData,
          }, { onConflict: 'project_id,asin' })

        if (insertError) {
          console.error('[v0] Error inserting competitor data:', insertError)
        } else {
          results.push({ 
            asin, 
            success: true, 
            reviewCount: compData.reviews.length,
            reviewsFetched: compData.reviewsFetched 
          })
        }
      }
    }

    // Update project status
    await supabase
      .from('projects')
      .update({ status: 'scraped' })
      .eq('id', projectId)

    return NextResponse.json({ 
      success: true, 
      results,
      totalProducts: results.length,
      totalReviews: results.reduce((acc, r) => acc + r.reviewCount, 0)
    })

  } catch (error) {
    console.error('[v0] Scrape error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
