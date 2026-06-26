'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Check, CreditCard, Loader2, Sparkles } from 'lucide-react'
import { CREDIT_PACKAGES, type CreditPackage } from '@/lib/products'
import type { Profile, Purchase } from '@/lib/types'
import dynamic from 'next/dynamic'

const Checkout = dynamic(() => import('@/components/checkout'), { ssr: false })

function CreditsPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedPackage = searchParams.get('package')
  
  const [profile, setProfile] = useState<Profile | null>(null)
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [showCheckout, setShowCheckout] = useState(false)
  const [checkoutPackage, setCheckoutPackage] = useState<CreditPackage | null>(null)

  const supabase = createClient()

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (selectedPackage) {
      const pkg = CREDIT_PACKAGES.find(p => p.id === selectedPackage)
      if (pkg) {
        setCheckoutPackage(pkg)
        setShowCheckout(true)
      }
    }
  }, [selectedPackage])

  async function loadData() {
    setLoading(true)
    
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push('/login')
      return
    }

    // Load profile
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileData) setProfile(profileData)

    // Load purchase history
    const { data: purchasesData } = await supabase
      .from('purchases')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)

    if (purchasesData) setPurchases(purchasesData)

    setLoading(false)
  }

  function selectPackage(pkg: CreditPackage) {
    setCheckoutPackage(pkg)
    setShowCheckout(true)
    router.push(`/dashboard/credits?package=${pkg.id}`)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (showCheckout && checkoutPackage) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Complete Your Purchase</h1>
          <p className="text-muted-foreground">
            {checkoutPackage.name} - {checkoutPackage.credits} credits for ${(checkoutPackage.priceInCents / 100).toFixed(2)}
          </p>
        </div>
        
        <Card>
          <CardContent className="pt-6">
            <Checkout packageId={checkoutPackage.id} />
          </CardContent>
        </Card>

        <div className="text-center">
          <Button 
            variant="ghost" 
            onClick={() => {
              setShowCheckout(false)
              setCheckoutPackage(null)
              router.push('/dashboard/credits')
            }}
          >
            Cancel and go back
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Credits</h1>
          <p className="text-muted-foreground">Purchase credits to download your generated images</p>
        </div>
        <Card className="px-6 py-4">
          <div className="flex items-center gap-4">
            <CreditCard className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Your Balance</p>
              <p className="text-3xl font-bold">{profile?.credits || 0}</p>
            </div>
          </div>
        </Card>
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-4">Credit Packages</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {CREDIT_PACKAGES.map(pkg => (
            <Card 
              key={pkg.id} 
              className={`relative ${pkg.popular ? 'border-primary shadow-lg' : ''}`}
            >
              {pkg.popular && (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">
                  Most Popular
                </Badge>
              )}
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  {pkg.name}
                  <span className="text-2xl">${(pkg.priceInCents / 100).toFixed(0)}</span>
                </CardTitle>
                <CardDescription>{pkg.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <span className="font-medium">{pkg.credits} image downloads</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4" />
                    <span>High-resolution images</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4" />
                    <span>Amazon-optimized formats</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4" />
                    <span>Instant download</span>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button 
                  className="w-full" 
                  variant={pkg.popular ? 'default' : 'outline'}
                  onClick={() => selectPackage(pkg)}
                >
                  Buy Now
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>

      {purchases.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-4">Purchase History</h2>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {purchases.map(purchase => (
                  <div 
                    key={purchase.id} 
                    className="flex items-center justify-between py-3 border-b last:border-0"
                  >
                    <div>
                      <p className="font-medium">{purchase.package_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(purchase.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">+{purchase.credits_purchased} credits</p>
                      <p className="text-sm text-muted-foreground">
                        ${(purchase.amount_paid / 100).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

export default function CreditsPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    }>
      <CreditsPageContent />
    </Suspense>
  )
}
