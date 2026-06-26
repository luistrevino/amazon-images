import { type NextRequest, NextResponse } from 'next/server'
import { getStripe } from '@/lib/stripe'
import { createClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'

// Use service role for webhook - bypasses RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json({ error: 'No signature' }, { status: 400 })
  }

  let event: Stripe.Event

  try {
    const stripe = getStripe()
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    console.error('[v0] Webhook signature verification failed:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session

    const userId = session.metadata?.userId
    const packageId = session.metadata?.packageId
    const credits = parseInt(session.metadata?.credits || '0', 10)

    if (!userId || !credits) {
      console.error('[v0] Missing metadata in checkout session')
      return NextResponse.json({ error: 'Missing metadata' }, { status: 400 })
    }

    try {
      // Record the purchase
      await supabaseAdmin
        .from('purchases')
        .insert({
          user_id: userId,
          package_id: packageId,
          package_name: session.line_items?.data[0]?.description || packageId,
          credits_purchased: credits,
          amount_paid: session.amount_total || 0,
          stripe_session_id: session.id,
        })

      // Update user credits
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('credits')
        .eq('id', userId)
        .single()

      const currentCredits = profile?.credits || 0

      await supabaseAdmin
        .from('profiles')
        .update({ credits: currentCredits + credits })
        .eq('id', userId)

      console.log(`[v0] Added ${credits} credits to user ${userId}`)

    } catch (error) {
      console.error('[v0] Error processing payment:', error)
      return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
    }
  }

  return NextResponse.json({ received: true })
}
