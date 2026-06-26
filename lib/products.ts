export interface CreditPackage {
  id: string
  name: string
  description: string
  credits: number
  priceInCents: number
  popular?: boolean
}

// Credit packages for the listing image generator
// Prices stored in cents for Stripe
export const CREDIT_PACKAGES: CreditPackage[] = [
  {
    id: 'starter-5',
    name: 'Starter Pack',
    description: '5 image downloads - Perfect for trying the service',
    credits: 5,
    priceInCents: 2900, // $29
  },
  {
    id: 'standard-10',
    name: 'Standard Pack',
    description: '10 image downloads - Best value for single listings',
    credits: 10,
    priceInCents: 4900, // $49
    popular: true,
  },
  {
    id: 'pro-30',
    name: 'Pro Pack',
    description: '30 image downloads - For multiple product listings',
    credits: 30,
    priceInCents: 9900, // $99
  },
]
