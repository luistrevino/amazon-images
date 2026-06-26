-- Seed default image rules for 7 Amazon slots
-- These can be customized by admins later

INSERT INTO public.image_rules (slot_type, slot_number, display_name, description, amazon_guidelines, best_practices, prompt_template, active)
VALUES 
(
  'main',
  1,
  'Main Image',
  'The primary product image shown in search results and at the top of the listing.',
  'Pure white background (RGB 255,255,255). Product must fill 85% of the image frame. No text, graphics, or watermarks. No accessories unless included. Product must be in focus and professionally lit.',
  'Show the product at its most attractive angle. Ensure all details are crisp and clear. Use professional studio lighting. Remove all shadows except natural product shadows.',
  'Professional product photography of [PRODUCT], pure white background RGB 255,255,255, studio lighting, product fills 85% of frame, sharp focus, no text or graphics, commercial quality, 8k resolution',
  true
),
(
  'lifestyle',
  2,
  'Lifestyle Image',
  'Shows the product being used in a real-life context by the target demographic.',
  'Can include lifestyle settings and people. Must clearly show the product. Should appeal to the target audience. No offensive or inappropriate content.',
  'Show the ideal customer using or enjoying the product. Create an aspirational scene. Ensure the product remains the focal point. Use natural, warm lighting.',
  'Lifestyle photography of [PRODUCT] being used by [TARGET_DEMOGRAPHIC], natural setting, warm lighting, aspirational scene, product as focal point, authentic moment, professional photography',
  true
),
(
  'infographic',
  3,
  'Features Infographic',
  'Highlights key features and benefits with text callouts and visual explanations.',
  'Text must be readable at thumbnail size. Can include icons, callouts, and benefit statements. Product should still be prominently featured.',
  'Focus on 3-5 key benefits that address customer pain points. Use clear, concise text. Include visual icons or callouts. Maintain brand consistency.',
  'Product infographic for [PRODUCT] showing key features: [FEATURES], clean modern design, visual callouts, icons highlighting benefits, professional layout, easy to read text, product prominently displayed',
  true
),
(
  'size_scale',
  4,
  'Size & Scale',
  'Demonstrates product dimensions and scale using comparison objects or measurements.',
  'Measurements should be accurate. Comparison objects should be universally recognizable. Clear visual representation of size.',
  'Use common objects for scale (hand, coin, ruler). Show multiple angles if dimensions vary. Include exact measurements when helpful.',
  'Product size comparison photo of [PRODUCT] with scale reference objects, showing dimensions [DIMENSIONS], clean background, clear size visualization, professional product photography',
  true
),
(
  'packaging',
  5,
  'Packaging & Contents',
  'Shows what the customer will receive - the packaging and all included items.',
  'Must accurately represent what is included in the purchase. Show all components clearly. Packaging should be presentable.',
  'Arrange all items neatly. Show the unboxing experience. Highlight any bonus items or accessories. Make packaging look premium.',
  'Product packaging and contents shot for [PRODUCT], showing all included items: [CONTENTS], neatly arranged, unboxing presentation, clean background, professional photography',
  true
),
(
  'detail',
  6,
  'Detail Shot',
  'Close-up photography showcasing quality, texture, materials, or craftsmanship.',
  'Must be high resolution to show detail. Should highlight quality aspects. Focus on differentiating features.',
  'Show texture, stitching, materials, or unique design elements. Use macro photography techniques. Highlight what makes the product premium.',
  'Macro detail photography of [PRODUCT] showing [DETAIL_FOCUS], extreme close-up, texture and quality visible, professional macro lens, studio lighting, showcasing craftsmanship',
  true
),
(
  'social_proof',
  7,
  'Social Proof',
  'Features ratings, reviews, awards, or trust signals that build credibility.',
  'Claims must be verifiable. Cannot use fake reviews or misleading statistics. Any awards or certifications must be legitimate.',
  'Highlight star ratings, review quotes, certifications, or media mentions. Use clean, trustworthy design. Make statistics prominent.',
  'Product social proof image for [PRODUCT] featuring customer satisfaction, clean modern design with trust elements, professional layout showing ratings and positive feedback, credibility-focused composition',
  true
)
ON CONFLICT (slot_type) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  description = EXCLUDED.description,
  amazon_guidelines = EXCLUDED.amazon_guidelines,
  best_practices = EXCLUDED.best_practices,
  prompt_template = EXCLUDED.prompt_template,
  updated_at = NOW();
