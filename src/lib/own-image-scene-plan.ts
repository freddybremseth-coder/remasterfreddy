/** Compatibility scene descriptors for the existing renderer's eight-scene contract.
 * They identify actual image slots, not invented subjects or AI generation prompts.
 */
export function ownImageScenePlan(imageUrls: readonly string[]): string[] | null {
  if (imageUrls.length !== 8 || new Set(imageUrls).size !== 8 ||
      imageUrls.some(url => !url.startsWith("https://"))) return null;
  return imageUrls.map((_, index) =>
    `Scene ${index + 1}: Bruk valgt originalbilde nummer ${index + 1} i den godkjente bilderekkefølgen. Behold motivet uendret.`);
}
