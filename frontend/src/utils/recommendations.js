/**
 * Builds genuine product recommendations for a given product from the
 * live published WooCommerce catalog.
 *
 * Rules:
 * - Excludes the currently opened product and deduplicates by ID
 * - Prioritizes products sharing the same category (case-insensitive)
 * - Falls back to published products from other categories when needed
 * - Prefers featured items first within each tier
 */
export function getRelatedProducts(currentProduct, allProducts = [], limit = 8) {
  if (!currentProduct || !Array.isArray(allProducts) || allProducts.length === 0) {
    return [];
  }

  const normalize = (val) => String(val || '').trim().toLowerCase();
  const currentId = Number(currentProduct.id);
  const currentCats = new Set(
    [
      currentProduct.category,
      ...(Array.isArray(currentProduct.categories) ? currentProduct.categories : [])
    ]
      .map(normalize)
      .filter(Boolean)
  );

  const seenIds = new Set();
  const sameCategory = [];
  const otherCategories = [];

  allProducts.forEach((candidate) => {
    if (!candidate || candidate.id == null) return;
    const cid = Number(candidate.id);
    if (cid === currentId || seenIds.has(cid)) return;
    seenIds.add(cid);

    const candCats = [
      candidate.category,
      ...(Array.isArray(candidate.categories) ? candidate.categories : [])
    ]
      .map(normalize)
      .filter(Boolean);

    const matchesCategory = candCats.some((cat) => currentCats.has(cat));
    if (matchesCategory) {
      sameCategory.push(candidate);
    } else {
      otherCategories.push(candidate);
    }
  });

  const sortFeaturedFirst = (a, b) =>
    Number(Boolean(b.featured)) - Number(Boolean(a.featured));

  sameCategory.sort(sortFeaturedFirst);
  otherCategories.sort(sortFeaturedFirst);

  return [...sameCategory, ...otherCategories].slice(0, limit);
}
