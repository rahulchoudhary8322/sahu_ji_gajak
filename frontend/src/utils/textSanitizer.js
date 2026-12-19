/**
 * Safely decodes HTML entities (e.g. &amp;, &#038;, &quot;, &#39;, &nbsp;)
 * and strips residual markup without using innerHTML injection.
 */
const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  deg: '°',
};

export function decodeHtmlEntities(input) {
  if (input == null) return '';
  let text = String(input);
  if (!text) return '';

  // Strip HTML tags safely if any exist
  text = text.replace(/<[^>]*>/g, '');

  // Run up to 2 passes in case of double-encoded WooCommerce entities (&amp;amp;)
  for (let pass = 0; pass < 2; pass++) {
    const next = text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
      if (entity[0] === '#') {
        const isHex = entity[1] === 'x' || entity[1] === 'X';
        const code = parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10);
        if (!Number.isNaN(code) && code > 0 && code <= 0x10ffff) {
          try {
            return String.fromCodePoint(code);
          } catch {
            return match;
          }
        }
        return match;
      }
      const key = entity.toLowerCase();
      return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key)
        ? NAMED_ENTITIES[key]
        : match;
    });
    if (next === text) break;
    text = next;
  }

  return text.trim();
}

/**
 * Resolves the genuine Net Weight from saved product data without inventing values.
 */
export function formatNetWeight(product) {
  if (!product) return '';
  const direct = String(product.weight || '').trim();
  if (direct) return direct;

  const val = product.net_weight_value != null ? String(product.net_weight_value).trim() : '';
  if (val) {
    const unit = String(product.net_weight_unit || 'g').trim() || 'g';
    return `${val}${unit}`;
  }

  return '';
}
