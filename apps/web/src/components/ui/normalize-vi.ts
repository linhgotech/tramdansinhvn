/**
 * Vietnamese diacritic-insensitive normalizer for instant quick search
 * across all dropdowns, wards, stations, and admin lists.
 */
export function normalizeVi(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}
