-- Seed credit packages
-- stripe_price_id will be added after Stripe products are created

INSERT INTO public.credit_packages (name, credits, price_cents, description, active)
VALUES 
(
  'Starter',
  5,
  2900,
  'Perfect for trying out the service. Generate images for 1 product.',
  true
),
(
  'Standard',
  10,
  4900,
  'Best value for regular sellers. Generate images for 1-2 products.',
  true
),
(
  'Pro',
  30,
  9900,
  'For agencies and power sellers. Generate images for multiple products.',
  true
)
ON CONFLICT DO NOTHING;
