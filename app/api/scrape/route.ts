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

// Classify a competitor entry: a bare ASIN, an Amazon URL (extract the ASIN),
// or a generic product URL from another store (C4).
function classifyEntry(entry: string): { kind: 'asin' | 'generic'; asin?: string; url?: string } {
  const v = entry.trim()
  if (/^[A-Z0-9]{10}$/i.test(v)) {
    return { kind: 'asin', asin: v.toUpperCase() }
  }
  // Amazon URL → extract ASIN
  const isAmazon = /(^|\.)amazon\./i.test(v)
  const asinMatch = v.match(/\/(?:dp|gp\/product|product)\/([A-Z0-9]{10})/i) || v.match(/\/([A-Z0-9]{10})(?:[/?]|$)/i)
  if (isAmazon && asinMatch) {
    return { kind: 'asin', asin: asinMatch[1].toUpperCase() }
  }
  return { kind: 'generic', url: v }
}

// Strip HTML to readable text and pull out a title + description for a generic
// (non-Amazon) competitor URL. Uses Scrapingdog's generic scrape to avoid bot
// blocks, falling back to a direct fetch.
async function scrapeGenericUrl(url: string) {
  let html = ''
  try {
    const apiUrl = `https://api.scrapingdog.com/scrape?api_key=${SCRAPINGDOG_API_KEY}&url=${encodeURIComponent(url)}&dynamic=false`
    const res = await fetch(apiUrl)
    if (res.ok) {
      html = await res.text()
    }
  } catch (e) {
    console.error('[v0] Generic scrape via Scrapingdog failed, trying direct fetch', e)
  }

  if (!html) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ImageBot/1.0)' } })
      if (res.ok) html = await res.text()
    } catch (e) {
      console.error('[v0] Direct fetch of generic URL failed', e)
    }
  }

  if (!html) {
    return { product: null, reviews: [] as unknown[], reviewsFetched: 0 }
  }

  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i)
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)
    || html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i)

  // Crude body text extraction for additional context (limited length).
  const bodyText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4000)

  return {
    product: {
      title: titleMatch?.[1]?.trim() || url,
      description: descMatch?.[1]?.trim() || bodyText.slice(0, 1000),
      features: [] as string[],
      page_text: bodyText,
    },
    reviews: [] as unknown[],
    reviewsFetched: 0,
  }
}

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

    // Scrape main product — only if the project has an ASIN. Products that are
    // not yet listed on Amazon (G1) are defined by product_summary/description
    // captured at creation time, and analyze/route.ts uses that text directly.
    const mainAsin = project.main_asin
    const mainData = mainAsin
      ? await scrapeProduct(mainAsin, domain)
      : { product: null, reviews: [] as unknown[], reviewsFetched: 0 }

    if (mainAsin && mainData.product) {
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

    // Scrape competitor products. Each entry may be an ASIN, an Amazon URL, or a
    // generic product URL from another store (C4).
    const competitorEntries = project.competitor_asins || []
    for (const entry of competitorEntries) {
      const classified = classifyEntry(entry)
      const storeKey = classified.kind === 'asin' ? classified.asin! : entry
      const compData = classified.kind === 'asin'
        ? await scrapeProduct(classified.asin!, domain)
        : await scrapeGenericUrl(entry)

      if (compData.product) {
        const product = compData.product as Record<string, unknown>
        const { error: insertError } = await supabase
          .from('amazon_data')
          .upsert({
            project_id: projectId,
            asin: storeKey,
            marketplace: project.marketplace,
            is_competitor: true,
            product_title: (product.title || product.product_title || null) as string | null,
            product_description: (product.description || product.product_description || null) as string | null,
            bullet_points: (product.features || product.feature_bullets || []) as unknown,
            price: (product.price as string | number | undefined)?.toString()?.replace(/[^\d.,]/g, '') || null,
            rating: parseRating(product.rating),
            review_count: parseReviewCount(product.reviews_count || product.total_reviews || product.ratings_total),
            reviews: compData.reviews,
            raw_data: compData,
          }, { onConflict: 'project_id,asin' })

        if (insertError) {
          console.error('[v0] Error inserting competitor data:', insertError)
        } else {
          results.push({
            asin: storeKey,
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
