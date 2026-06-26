'use server'

import { getStripe } from '@/lib/stripe'
import { CREDIT_PACKAGES } from '@/lib/products'
import { createClient } from '@/lib/supabase/server'

export async function startCheckoutSession(packageId: string) {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    throw new Error('User not authenticated')
  }

  const creditPackage = CREDIT_PACKAGES.find((p) => p.id === packageId)
  if (!creditPackage) {
    throw new Error(`Package with id "${packageId}" not found`)
  }

  const stripe = getStripe()

  const session = await stripe.checkout.sessions.create({
    ui_mode: 'embedded' as const,
    redirect_on_completion: 'never' as const,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: creditPackage.name,
            description: creditPackage.description,
          },
          unit_amount: creditPackage.priceInCents,
        },
        quantity: 1,
      },
    ],
    metadata: {
      userId: user.id,
      packageId: creditPackage.id,
      credits: String(creditPackage.credits),
    },
    mode: 'payment' as const,
  })

  return session.client_secret
}
