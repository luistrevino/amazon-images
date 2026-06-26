'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2, Save, Check } from 'lucide-react'
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field'
import { CREDIT_PACKAGES } from '@/lib/products'

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setLoading(false)
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure platform settings</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Credit Packages</CardTitle>
          <CardDescription>
            Current credit packages available for purchase. To modify prices, update the lib/products.ts file.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {CREDIT_PACKAGES.map(pkg => (
              <div 
                key={pkg.id}
                className="flex items-center justify-between py-3 border-b last:border-0"
              >
                <div>
                  <p className="font-medium">{pkg.name}</p>
                  <p className="text-sm text-muted-foreground">{pkg.description}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">${(pkg.priceInCents / 100).toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground">{pkg.credits} credits</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>API Configuration</CardTitle>
          <CardDescription>
            API keys are configured via environment variables for security.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Field>
              <FieldLabel>Scrapingdog API Key</FieldLabel>
              <Input 
                type="password" 
                value="••••••••••••••••" 
                disabled 
              />
              <FieldDescription>
                Set via SCRAPINGDOG_API_KEY environment variable
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel>OpenAI API Key</FieldLabel>
              <Input 
                type="password" 
                value="••••••••••••••••" 
                disabled 
              />
              <FieldDescription>
                Set via OPENAI_API_KEY environment variable
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel>fal.ai API Key</FieldLabel>
              <Input 
                type="password" 
                value="••••••••••••••••" 
                disabled 
              />
              <FieldDescription>
                Set via FAL_KEY environment variable
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel>Stripe Secret Key</FieldLabel>
              <Input 
                type="password" 
                value="••••••••••••••••" 
                disabled 
              />
              <FieldDescription>
                Set via STRIPE_SECRET_KEY environment variable
              </FieldDescription>
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Supported Marketplaces</CardTitle>
          <CardDescription>
            Amazon marketplaces supported by the scraping service
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { code: 'US', name: 'United States', domain: 'amazon.com' },
              { code: 'UK', name: 'United Kingdom', domain: 'amazon.co.uk' },
              { code: 'DE', name: 'Germany', domain: 'amazon.de' },
              { code: 'FR', name: 'France', domain: 'amazon.fr' },
              { code: 'IT', name: 'Italy', domain: 'amazon.it' },
              { code: 'ES', name: 'Spain', domain: 'amazon.es' },
              { code: 'JP', name: 'Japan', domain: 'amazon.co.jp' },
              { code: 'IN', name: 'India', domain: 'amazon.in' },
              { code: 'CA', name: 'Canada', domain: 'amazon.ca' },
              { code: 'MX', name: 'Mexico', domain: 'amazon.com.mx' },
              { code: 'AU', name: 'Australia', domain: 'amazon.com.au' },
            ].map(market => (
              <div key={market.code} className="p-3 rounded-md bg-muted/50">
                <p className="font-medium">{market.code}</p>
                <p className="text-sm text-muted-foreground">{market.name}</p>
                <p className="text-xs text-muted-foreground">{market.domain}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
