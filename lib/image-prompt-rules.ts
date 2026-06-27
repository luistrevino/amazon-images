// Global image rules distilled from the 06-26 meeting. These encode the
// "pre-loaded consultancy" knowledge that differentiates the platform from a
// generic image generator. They are injected into both the brief-generation
// prompt and the final image-generation prompt.

/** Rules that apply to every generated image. */
export const GLOBAL_IMAGE_RULES = [
  'Do NOT change the product itself: keep dimensions, proportions, the position of parts, and the side of any mechanism (e.g. a recliner lever on the right stays on the right). Never relocate or resize pieces.',
  'Do NOT invent attributes, contents, or details the product does not have.',
  'Communicate the BENEFIT / the "why", not just a label. For example, instead of only writing "Water resistant", show the advantage (e.g. water beading off, or a leak in a closet that does not damage the product).',
  'Put at most 1–2 messages per image. Never cram four claims into one image — it overwhelms and the customer ignores it.',
  'Do NOT copy competitors\' image style or bad practices. Use competitor data only as information about what matters to buyers.',
  'Make the product stand out from competitors: if everyone uses the same color (e.g. purple), choose a color that pops. The product must never get lost in the composition.',
  'White background is the default, but it is OK to break that rule with a tinted, blurred, or colored background when it makes the product stand out (especially furniture). US marketplaces are stricter — keep it tasteful.',
  'When highlighting a differentiator, use clear callouts or zoom circles pointing to the specific feature (e.g. extra-padded armrest, recline system).',
]

/** Extra rules specific to the MAIN image (the one shown in search results). */
export const MAIN_IMAGE_RULES = [
  'The main image is the most important — it decides whether the customer clicks. Optimize it heavily.',
  'It is OK and recommended to add text/labels that communicate key info even if it is not printed on the packaging: quantity (e.g. "120 pack", "4 pack") or the single most critical attribute (e.g. "100% natural", "water resistant").',
  'Any added text must look like it is PART OF THE PACKAGING/label, not a separate banner or badge floating over the image — Amazon rejects banners but accepts on-package labeling.',
  'If the packaging is generic, plain, or does not show the brand, prefer the product itself or an enhanced/labeled version over a bare unattractive box.',
  'For multipack products, communicate the quantity prominently (show multiple units and/or a clear number).',
]

/** Rules specific to secondary (non-main) images. */
export const SECONDARY_IMAGE_RULES = [
  'Secondary images should each communicate one clear idea (in use, detail/zoom, packaging/contents, size, features).',
  'Show the product in use when it helps the target customer picture the benefit.',
  'For products sold in packs or with many variants/flavors/colors, show the assortment so the customer understands what they get.',
]

function bullets(rules: string[]): string {
  return rules.map(r => `- ${r}`).join('\n')
}

/**
 * Returns the rules block to inject into a prompt, tailored to whether the slot
 * is the main image or a secondary one.
 */
export function getImageRulesText(slotType: string): string {
  const isMain = slotType === 'main'
  const specific = isMain ? MAIN_IMAGE_RULES : SECONDARY_IMAGE_RULES
  const heading = isMain ? 'Main image rules' : 'Secondary image rules'
  return [
    'Global image rules (always follow):',
    bullets(GLOBAL_IMAGE_RULES),
    '',
    `${heading}:`,
    bullets(specific),
  ].join('\n')
}

/** Combined rules block for the brief-generation step (covers main + secondary). */
export function getAllImageRulesText(): string {
  return [
    'Global image rules (always follow):',
    bullets(GLOBAL_IMAGE_RULES),
    '',
    'Main image rules:',
    bullets(MAIN_IMAGE_RULES),
    '',
    'Secondary image rules:',
    bullets(SECONDARY_IMAGE_RULES),
  ].join('\n')
}
