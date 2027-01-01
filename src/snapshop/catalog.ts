/**
 * Pure TypeScript port of SnapShop's domain models, query builder,
 * price filter, sort/filter pipeline, and MerchantUrlResolver.
 * Uses plain objects/as-const instead of TS enums so Node 24 runs tests directly.
 */

export interface Product {
  id: string;
  title: string;
  price: string;
  source: string;
  imageUrl: string;
  buyUrl: string;
  rating: number | null;
  reviewsCount: number | null;
  category: string;
  keywords: string[];
  isWishlisted?: boolean;
}

export interface RecognizedProductInfo {
  productTitle?: string;
  category?: string;
  productType?: string;
  brand?: string;
  model?: string;
  color?: string;
  targetAudience?: string;
  searchQueries?: string[];
  keywords?: string[];
}

export type SortOptionId =
  | 'RECOMMENDED'
  | 'PRICE_LOW_HIGH'
  | 'PRICE_HIGH_LOW'
  | 'RATING';

export const SORT_OPTIONS: { id: SortOptionId; displayName: string }[] = [
  { id: 'RECOMMENDED', displayName: 'Recommended' },
  { id: 'PRICE_LOW_HIGH', displayName: 'Price: Low to High' },
  { id: 'PRICE_HIGH_LOW', displayName: 'Price: High to Low' },
  { id: 'RATING', displayName: 'Rating: High to Low' },
];

export type PriceRangeId =
  | 'ALL'
  | 'UNDER_1000'
  | 'FROM_1000_TO_5000'
  | 'FROM_5000_TO_10000'
  | 'OVER_10000';

export const PRICE_RANGES: {
  id: PriceRangeId;
  displayName: string;
  minInclusive: number | null;
  maxExclusive: number | null;
}[] = [
  { id: 'ALL', displayName: 'All prices', minInclusive: null, maxExclusive: null },
  { id: 'UNDER_1000', displayName: 'Under ₹1,000', minInclusive: null, maxExclusive: 1000 },
  { id: 'FROM_1000_TO_5000', displayName: '₹1,000 – ₹5,000', minInclusive: 1000, maxExclusive: 5000 },
  { id: 'FROM_5000_TO_10000', displayName: '₹5,000 – ₹10,000', minInclusive: 5000, maxExclusive: 10000 },
  { id: 'OVER_10000', displayName: '₹10,000+', minInclusive: 10000, maxExclusive: null },
];

export interface AppliedFilters {
  minRating: number;
  merchant: string | null;
  priceRange: PriceRangeId;
}

// Mirrors PriceRangeFilter.matches(price)
export function matchesPriceRange(rangeId: PriceRangeId, price: number): boolean {
  const def = PRICE_RANGES.find((r) => r.id === rangeId);
  if (!def || def.id === 'ALL') return true;
  const minOk = def.minInclusive === null || price >= def.minInclusive;
  const maxOk = def.maxExclusive === null || price < def.maxExclusive;
  return minOk && maxOk;
}

// Mirrors Product.numericPrice
export function parseNumericPrice(price: string | null | undefined): number {
  if (!price || !price.trim()) return 0;
  const sanitized = price.replaceAll(',', '').replace(/[^0-9.]/g, '');
  const parts = sanitized.split('.');
  const cleanStr = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : sanitized;
  const value = Number.parseFloat(cleanStr);
  return Number.isFinite(value) ? value : 0;
}

function sanitizeQuery(query: string): string {
  const cleaned = query
    .replace(/["'(){}[\]+:*#&/\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const word of cleaned.split(' ')) {
    const low = word.toLowerCase();
    if (low && !seen.has(low)) {
      seen.add(low);
      unique.push(word);
    }
  }
  return unique.join(' ').trim();
}

function containsSimilarQuery(list: string[], candidate: string): boolean {
  const low = candidate.toLowerCase();
  return list.some((item) => item.toLowerCase() === low);
}

function isFashionOrWearable(category: string): boolean {
  const c = category.toLowerCase();
  return (
    c.includes('fashion') ||
    c.includes('footwear') ||
    c.includes('clothing') ||
    c.includes('apparel')
  );
}

// Mirrors RecognizedProductInfo.generateSearchQueries()
export function generateSearchQueries(info: RecognizedProductInfo): string[] {
  const queries: string[] = [];
  const brand = info.brand ?? '';
  const model = info.model ?? '';
  const productType = info.productType ?? '';
  const color = info.color ?? '';
  const category = info.category ?? '';
  const targetAudience = info.targetAudience ?? '';
  const keywords = info.keywords ?? [];

  for (const raw of info.searchQueries ?? []) {
    const s = sanitizeQuery(raw);
    if (s && !containsSimilarQuery(queries, s)) queries.push(s);
  }

  // Primary algorithmic query: [Audience] + [Brand] + [Model] + [ProductType] + [Color]
  const primaryParts: string[] = [];
  if (targetAudience && isFashionOrWearable(category)) primaryParts.push(targetAudience);
  if (brand) primaryParts.push(brand);
  if (model) {
    const cleanModel =
      brand && model.toLowerCase().startsWith(brand.toLowerCase())
        ? model.slice(brand.length).trim()
        : model;
    if (cleanModel) primaryParts.push(cleanModel);
  }
  if (productType && !model.toLowerCase().includes(productType.toLowerCase())) {
    primaryParts.push(productType);
  }
  if (!brand && !model) {
    if (color) primaryParts.push(color);
    const firstKw = keywords.find(
      (kw) =>
        kw.toLowerCase() !== productType.toLowerCase() &&
        kw.toLowerCase() !== category.toLowerCase()
    );
    if (firstKw) primaryParts.push(firstKw);
  }
  const primary = sanitizeQuery(primaryParts.join(' '));
  if (primary && !containsSimilarQuery(queries, primary)) queries.push(primary);

  // Fallback / broader query
  const fallbackParts: string[] = [];
  if (targetAudience && isFashionOrWearable(category)) fallbackParts.push(targetAudience);
  if (brand) {
    fallbackParts.push(brand);
    if (productType && !brand.toLowerCase().includes(productType.toLowerCase())) {
      fallbackParts.push(productType);
    }
  } else if (productType) {
    if (color) fallbackParts.push(color);
    fallbackParts.push(productType);
  } else if (category && category.toLowerCase() !== 'electronics') {
    fallbackParts.push(category);
  }
  const fallback = sanitizeQuery(fallbackParts.join(' '));
  if (fallback && !containsSimilarQuery(queries, fallback)) queries.push(fallback);

  const titleQ = sanitizeQuery(info.productTitle ?? '');
  if (titleQ && !containsSimilarQuery(queries, titleQ)) queries.push(titleQ);

  const def = sanitizeQuery(productType || 'trending products');
  if (def && !containsSimilarQuery(queries, def)) queries.push(def);

  return (queries.length ? queries : ['trending products']).slice(0, 4);
}

// ==========================================
// MerchantUrlResolver (pure TS port)
// ==========================================
const GOOGLE_TRACKING_PARAMS = new Set([
  'rct',
  'esrc',
  'usg',
  'ved',
  'ei',
  'opi',
  'cd',
  'biw',
  'bih',
  'sa',
  'sig',
]);

const REDIRECT_PARAM_KEYS = [
  'adurl',
  'url',
  'q',
  'dest',
  'destination',
  'target',
  'redirect_url',
  'r',
];

export function isGoogleUrl(url: string | null | undefined): boolean {
  if (!url || !url.trim()) return false;
  const clean = url.trim().toLowerCase();
  try {
    const parsed = new URL(clean);
    const host = parsed.hostname || '';
    return host.includes('google.') || host.endsWith('google') || host === 'goo.gl';
  } catch {
    return (
      clean.includes('google.com') ||
      clean.includes('google.co.') ||
      clean.includes('google.to')
    );
  }
}

export function cleanMerchantUrl(url: string): string {
  if (isGoogleUrl(url)) return url;
  const qIdx = url.indexOf('?');
  if (qIdx === -1) return url;
  const base = url.slice(0, qIdx);
  const hashIdx = url.indexOf('#', qIdx + 1);
  const query = hashIdx === -1 ? url.slice(qIdx + 1) : url.slice(qIdx + 1, hashIdx);
  const fragment = hashIdx === -1 ? '' : url.slice(hashIdx);
  const kept = query.split('&').filter((param) => {
    const key = param.split('=')[0].toLowerCase();
    return !GOOGLE_TRACKING_PARAMS.has(key);
  });
  return kept.length ? `${base}?${kept.join('&')}${fragment}` : `${base}${fragment}`;
}

function parseCandidateValue(rawValue: string): string | null {
  let cleanValue = rawValue;
  for (const param of GOOGLE_TRACKING_PARAMS) {
    const idx = cleanValue.indexOf(`&${param}=`);
    if (idx !== -1) cleanValue = cleanValue.slice(0, idx);
  }
  let candidate = cleanValue;
  for (let d = 0; d < 3; d++) {
    const trimmed = candidate.trim();
    if (/^https?:\/\//i.test(trimmed) && !isGoogleUrl(trimmed)) {
      return trimmed;
    }
    let decoded = candidate;
    try {
      decoded = decodeURIComponent(candidate.replace(/\+/g, '%20'));
    } catch {
      break;
    }
    if (decoded === candidate) break;
    candidate = decoded;
  }
  const finalCheck = candidate.trim();
  return /^https?:\/\//i.test(finalCheck) && !isGoogleUrl(finalCheck) ? finalCheck : null;
}

function extractDestinationFromGoogle(googleUrl: string): string | null {
  const qIdx = googleUrl.indexOf('?');
  if (qIdx === -1 || qIdx >= googleUrl.length - 1) return null;
  const query = googleUrl.slice(qIdx + 1).split('#')[0];
  for (const key of REDIRECT_PARAM_KEYS) {
    const marker = `${key}=`;
    let pos = 0;
    while (pos < query.length) {
      const found = query.indexOf(marker, pos);
      if (found === -1) break;
      if (found === 0 || query[found - 1] === '&') {
        const candidate = parseCandidateValue(query.slice(found + marker.length));
        if (candidate) return candidate;
      }
      pos = found + marker.length;
    }
  }
  return null;
}

export function unwrapGoogleUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  let current = url.trim();
  for (let i = 0; i < 3; i++) {
    if (!isGoogleUrl(current)) return cleanMerchantUrl(current);
    const extracted = extractDestinationFromGoogle(current);
    if (extracted && extracted !== current) current = extracted;
    else break;
  }
  return !isGoogleUrl(current) ? cleanMerchantUrl(current) : current;
}

function encodePlus(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+');
}

function sanitizeMerchantTitle(title: string): string {
  return title
    .replace(/["'(){}[\]+:*#&/\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 8)
    .join(' ');
}

export function buildMerchantSearchUrl(
  source: string | null | undefined,
  title: string | null | undefined
): string | null {
  if (!source?.trim() || !title?.trim()) return null;
  const cleanTitle = sanitizeMerchantTitle(title);
  if (!cleanTitle) return null;
  const encoded = encodePlus(cleanTitle);
  const low = source.trim().toLowerCase();

  if (low.includes('flipkart')) return `https://www.flipkart.com/search?q=${encoded}`;
  if (low.includes('amazon')) return `https://www.amazon.in/s?k=${encoded}`;
  if (low.includes('myntra')) return `https://www.myntra.com/${encoded}`;
  if (low.includes('croma')) return `https://www.croma.com/searchB?q=${encoded}`;
  if (low.includes('reliance')) return `https://www.reliancedigital.in/search?q=${encoded}`;
  if (low.includes('tatacliq') || low.includes('tata cliq'))
    return `https://www.tatacliq.com/search/?searchCategory=all&text=${encoded}`;
  if (low.includes('meesho')) return `https://www.meesho.com/search?q=${encoded}`;
  if (low.includes('nykaa')) return `https://www.nykaa.com/search/result/?q=${encoded}`;
  if (low.includes('ajio')) return `https://www.ajio.com/search/?text=${encoded}`;
  if (low.includes('jiomart')) return `https://www.jiomart.com/search/${encoded}`;
  if (low.includes('.') && !low.includes('google')) {
    const domain = low.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (domain) return `https://www.${domain}/search?q=${encoded}`;
  }
  return null;
}

export function resolveDirectMerchantUrl(
  rawUrl: string | null | undefined,
  source?: string | null,
  title?: string | null
): string | null {
  const cleanRaw = rawUrl?.trim() ?? '';
  if (!cleanRaw) return buildMerchantSearchUrl(source, title);
  const unwrapped = unwrapGoogleUrl(cleanRaw);
  if (unwrapped && !isGoogleUrl(unwrapped)) return unwrapped;
  if (isGoogleUrl(unwrapped ?? cleanRaw)) {
    const merchant = buildMerchantSearchUrl(source, title);
    if (merchant) return merchant;
  }
  return unwrapped ?? cleanRaw;
}

// Mirrors ProductSearchViewModel.applySortAndFilters()
export function applySortAndFilters(
  products: Product[],
  sort: SortOptionId,
  filters: AppliedFilters
): Product[] {
  let result = products.slice();
  if (filters.minRating > 0) {
    result = result.filter((p) => (p.rating ?? 0) >= filters.minRating);
  }
  if (filters.merchant && filters.merchant.trim()) {
    const needle = filters.merchant.toLowerCase();
    result = result.filter((p) => p.source.toLowerCase().includes(needle));
  }
  if (filters.priceRange !== 'ALL') {
    result = result.filter((p) => {
      const n = parseNumericPrice(p.price);
      return n > 0 && matchesPriceRange(filters.priceRange, n);
    });
  }
  switch (sort) {
    case 'PRICE_LOW_HIGH':
      return result.sort((a, b) => {
        const na = parseNumericPrice(a.price);
        const nb = parseNumericPrice(b.price);
        return (na <= 0 ? Number.MAX_VALUE : na) - (nb <= 0 ? Number.MAX_VALUE : nb);
      });
    case 'PRICE_HIGH_LOW':
      return result.sort((a, b) => parseNumericPrice(b.price) - parseNumericPrice(a.price));
    case 'RATING':
      return result.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    case 'RECOMMENDED':
    default:
      return result;
  }
}

export function searchCatalog(products: Product[], query: string): Product[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return products;
  const tokens = clean.split(/\s+/).filter(Boolean);
  const scored = products
    .map((p) => {
      const hay = `${p.title} ${p.source} ${p.category} ${p.keywords.join(' ')}`.toLowerCase();
      let score = 0;
      if (p.category.toLowerCase() === clean) score += 6;
      if (hay.includes(clean)) score += 4;
      for (const tok of tokens) {
        if (p.title.toLowerCase().includes(tok)) score += 3;
        else if (p.category.toLowerCase().includes(tok)) score += 2;
        else if (hay.includes(tok)) score += 1;
      }
      return { p, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((s) => s.p);
}

export function buildDemoCatalog(art: Record<string, string>): Product[] {
  return [
    {
      id: 'echo-dot-5',
      title: 'Amazon Echo Dot 5th Gen Smart Speaker',
      price: '₹5,499',
      source: 'Amazon.in',
      imageUrl: art.smartSpeaker,
      buyUrl: 'https://www.google.com/url?url=https%3A%2F%2Fwww.amazon.in%2Fs%3Fk%3DEcho%2BDot%2B5th%2BGen&rct=j&ved=2ah',
      rating: 4.7,
      reviewsCount: 20000,
      category: 'Electronics',
      keywords: ['speaker', 'smart', 'alexa', 'bluetooth', 'electronics'],
    },
    {
      id: 'noise-twist-go',
      title: 'Noise NoiseFit Twist Go Smartwatch',
      price: '₹1,798',
      source: 'Gadgets Now',
      imageUrl: art.smartWatch,
      buyUrl: 'https://www.amazon.in/s?k=NoiseFit+Twist+Go',
      rating: 4.4,
      reviewsCount: 318,
      category: 'Shoes & Watches',
      keywords: ['watch', 'smartwatch', 'fitness', 'calling', 'electronics'],
    },
    {
      id: 'zeb-jet-pro',
      title: 'Zebronics Zeb-Jet PRO Gaming Headset',
      price: '₹1,299',
      source: 'Amazon',
      imageUrl: art.headphones,
      buyUrl: 'https://www.amazon.in/s?k=Zebronics+Jet+PRO',
      rating: 4.2,
      reviewsCount: 640,
      category: 'Gaming',
      keywords: ['headphones', 'headset', 'gaming', 'rgb', 'audio', 'electronics'],
    },
    {
      id: 'ikall-n12',
      title: 'IKALL N12 Android WiFi Tablet 10.4"',
      price: '₹4,073',
      source: 'Moglix',
      imageUrl: art.tablet,
      buyUrl: 'https://www.google.com/shopping/product/407312',
      rating: 4.0,
      reviewsCount: 33,
      category: 'Electronics',
      keywords: ['tablet', 'android', 'wifi', 'electronics'],
    },
    {
      id: 'airpods-pro-2',
      title: 'Sony WF-1000XM5 Wireless Earbuds ANC',
      price: '₹22,990',
      source: 'Croma',
      imageUrl: art.earbuds,
      buyUrl: 'https://www.google.com/shopping/product/229901',
      rating: 4.8,
      reviewsCount: 1840,
      category: 'Electronics',
      keywords: ['earbuds', 'wireless', 'anc', 'bluetooth', 'sony', 'audio'],
    },
    {
      id: 'boat-airdopes',
      title: 'boAt Airdopes 141 Wireless Earbuds',
      price: '₹999',
      source: 'Flipkart',
      imageUrl: art.earbuds,
      buyUrl: 'https://www.google.com/aclk?sa=l&adurl=https%3A%2F%2Fwww.flipkart.com%2Fsearch%3Fq%3Dboat%2Bairdopes%2B141',
      rating: 4.3,
      reviewsCount: 8420,
      category: 'Electronics',
      keywords: ['earbuds', 'wireless', 'boat', 'budget', 'audio'],
    },
    {
      id: 'oneplus-12r',
      title: 'OnePlus 12R 5G Smartphone (8GB/128GB)',
      price: '₹39,999',
      source: 'Reliance Digital',
      imageUrl: art.smartphone,
      buyUrl: 'https://www.google.com/shopping/product/399990',
      rating: 4.6,
      reviewsCount: 5120,
      category: 'Electronics',
      keywords: ['phone', 'smartphone', '5g', 'oneplus', 'mobile'],
    },
    {
      id: 'sony-wh1000xm5',
      title: 'Sony WH-1000XM5 Noise Cancelling Headphones',
      price: '₹26,490',
      source: 'Tata CLiQ',
      imageUrl: art.headphones,
      buyUrl: 'https://www.google.com/shopping/product/264900',
      rating: 4.9,
      reviewsCount: 3420,
      category: 'Electronics',
      keywords: ['headphones', 'wireless', 'sony', 'anc', 'audio'],
    },
    {
      id: 'echo-pop-alt',
      title: 'Amazon Echo Dot Smart Speaker (Flipkart Offer)',
      price: '₹5,199',
      source: 'Flipkart',
      imageUrl: art.smartSpeaker,
      buyUrl: 'https://www.flipkart.com/search?q=Amazon+Echo+Dot',
      rating: 4.6,
      reviewsCount: 4120,
      category: 'Electronics',
      keywords: ['speaker', 'echo', 'smart', 'bluetooth'],
    },
    {
      id: 'oversized-hoodie',
      title: 'Men Charcoal Oversized Fleece Hoodie',
      price: '₹1,499',
      source: 'Myntra',
      imageUrl: art.hoodie,
      buyUrl: 'https://www.google.com/shopping/product/149902',
      rating: 4.5,
      reviewsCount: 912,
      category: 'Fashion',
      keywords: ['hoodie', 'men', 'winter', 'black', 'fashion', 'clothing'],
    },
    {
      id: 'denim-jacket',
      title: 'Washed Indigo Relaxed Denim Jacket',
      price: '₹2,199',
      source: 'AJIO',
      imageUrl: art.jacket,
      buyUrl: 'https://www.google.com/shopping/product/219903',
      rating: 4.4,
      reviewsCount: 465,
      category: 'Fashion',
      keywords: ['jacket', 'denim', 'blue', 'fashion', 'men', 'clothing'],
    },
    {
      id: 'cotton-tee',
      title: 'Unisex Graphic Cotton Crewneck Tee',
      price: '₹599',
      source: 'Meesho',
      imageUrl: art.tshirt,
      buyUrl: 'https://www.google.com/shopping/product/59904',
      rating: 4.1,
      reviewsCount: 1290,
      category: 'Fashion',
      keywords: ['tshirt', 'shirt', 'cotton', 'fashion', 'summer'],
    },
    {
      id: 'puma-sneaker',
      title: 'PUMA Street Pulse Everyday Sneakers',
      price: '₹3,299',
      source: 'Flipkart',
      imageUrl: art.sneaker,
      buyUrl: 'https://www.google.com/url?url=https%3A%2F%2Fwww.flipkart.com%2Fsearch%3Fq%3Dpuma%2Bsneakers',
      rating: 4.5,
      reviewsCount: 730,
      category: 'Shoes & Watches',
      keywords: ['shoes', 'sneakers', 'footwear', 'puma', 'men'],
    },
    {
      id: 'nike-runner',
      title: 'Nike Air Stride Running Shoes',
      price: '₹6,495',
      source: 'Myntra',
      imageUrl: art.runningShoe,
      buyUrl: 'https://www.google.com/shopping/product/649505',
      rating: 4.7,
      reviewsCount: 2140,
      category: 'Shoes & Watches',
      keywords: ['shoes', 'running', 'nike', 'red', 'fitness', 'footwear'],
    },
    {
      id: 'titan-analog',
      title: 'Titan Classic Leather Analog Watch',
      price: '₹4,295',
      source: 'Tata CLiQ',
      imageUrl: art.analogWatch,
      buyUrl: 'https://www.google.com/shopping/product/429506',
      rating: 4.6,
      reviewsCount: 820,
      category: 'Shoes & Watches',
      keywords: ['watch', 'analog', 'leather', 'titan', 'classic'],
    },
    {
      id: 'vit-c-serum',
      title: 'Minimalist Vitamin C 15% Glow Serum 30ml',
      price: '₹699',
      source: 'Nykaa',
      imageUrl: art.serum,
      buyUrl: 'https://www.google.com/shopping/product/69907',
      rating: 4.6,
      reviewsCount: 9400,
      category: 'Beauty',
      keywords: ['serum', 'skincare', 'vitamin', 'beauty', 'glow'],
    },
    {
      id: 'hydra-cream',
      title: 'Hydra Ceramide Daily Gel Moisturizer',
      price: '₹449',
      source: 'Nykaa',
      imageUrl: art.moisturizer,
      buyUrl: 'https://www.google.com/shopping/product/44908',
      rating: 4.4,
      reviewsCount: 3110,
      category: 'Beauty',
      keywords: ['moisturizer', 'cream', 'beauty', 'skincare'],
    },
    {
      id: 'ceramic-mug',
      title: 'Minimalist Ceramic Coffee Mug 350ml',
      price: '₹429',
      source: 'Amazon.in',
      imageUrl: art.coffeeMug,
      buyUrl: 'https://www.amazon.in/s?k=Ceramic+Coffee+Mug+350ml',
      rating: 4.5,
      reviewsCount: 680,
      category: 'Home',
      keywords: ['mug', 'coffee', 'ceramic', 'kitchen', 'home'],
    },
    {
      id: 'desk-lamp',
      title: 'Architect Swing-Arm LED Study Lamp',
      price: '₹1,849',
      source: 'Flipkart',
      imageUrl: art.deskLamp,
      buyUrl: 'https://www.flipkart.com/search?q=LED+Study+Desk+Lamp',
      rating: 4.3,
      reviewsCount: 495,
      category: 'Home',
      keywords: ['lamp', 'desk', 'study', 'led', 'home', 'decor'],
    },
    {
      id: 'electric-kettle',
      title: 'Prestige Steel Electric Kettle 1.5L',
      price: '₹1,099',
      source: 'JioMart',
      imageUrl: art.kettle,
      buyUrl: 'https://www.google.com/shopping/product/109909',
      rating: 4.2,
      reviewsCount: 1580,
      category: 'Home',
      keywords: ['kettle', 'electric', 'kitchen', 'home'],
    },
    {
      id: 'insulated-bottle',
      title: 'Milton Stainless Steel Vacuum Bottle 1L',
      price: '₹899',
      source: 'Amazon.in',
      imageUrl: art.bottle,
      buyUrl: 'https://www.amazon.in/s?k=Milton+Vacuum+Bottle+1L',
      rating: 4.5,
      reviewsCount: 5400,
      category: 'Fitness',
      keywords: ['bottle', 'water', 'steel', 'gym', 'fitness', 'home'],
    },
    {
      id: 'dumbbell-set',
      title: 'Kore Adjustable Dumbbell Pair (10 kg)',
      price: '₹1,699',
      source: 'Flipkart',
      imageUrl: art.dumbbell,
      buyUrl: 'https://www.flipkart.com/search?q=Adjustable+Dumbbell+10kg',
      rating: 4.3,
      reviewsCount: 2380,
      category: 'Fitness',
      keywords: ['dumbbell', 'weights', 'gym', 'workout', 'fitness'],
    },
    {
      id: 'yoga-mat',
      title: 'Boldfit TPE Anti-Slip Yoga Mat 6mm',
      price: '₹749',
      source: 'Amazon.in',
      imageUrl: art.yogaMat,
      buyUrl: 'https://www.amazon.in/s?k=Boldfit+Yoga+Mat+6mm',
      rating: 4.6,
      reviewsCount: 4190,
      category: 'Fitness',
      keywords: ['yoga', 'mat', 'exercise', 'fitness', 'green'],
    },
    {
      id: 'game-controller',
      title: 'Cosmic Byte Wireless Gaming Controller',
      price: '₹2,499',
      source: 'Amazon.in',
      imageUrl: art.controller,
      buyUrl: 'https://www.amazon.in/s?k=Cosmic+Byte+Wireless+Controller',
      rating: 4.5,
      reviewsCount: 1620,
      category: 'Gaming',
      keywords: ['controller', 'gamepad', 'gaming', 'wireless'],
    },
    {
      id: 'mech-keyboard',
      title: 'Keychron K2 Mechanical Keyboard (75%)',
      price: '₹8,499',
      source: 'Croma',
      imageUrl: art.keyboard,
      buyUrl: 'https://www.croma.com/searchB?q=Keychron+K2+Keyboard',
      rating: 4.8,
      reviewsCount: 540,
      category: 'Gaming',
      keywords: ['keyboard', 'mechanical', 'gaming', 'desk'],
    },
    {
      id: 'gaming-mouse',
      title: 'Logitech G304 Wireless Gaming Mouse',
      price: '₹2,895',
      source: 'Reliance Digital',
      imageUrl: art.gamingMouse,
      buyUrl: 'https://www.reliancedigital.in/search?q=Logitech+G304',
      rating: 4.7,
      reviewsCount: 3890,
      category: 'Gaming',
      keywords: ['mouse', 'wireless', 'logitech', 'gaming'],
    },
  ];
}

export interface SampleScanTarget {
  id: string;
  label: string;
  artKey: string;
  recognized: RecognizedProductInfo;
}

export const SAMPLE_SCAN_TARGETS: SampleScanTarget[] = [
  {
    id: 'scan-speaker',
    label: 'Smart Speaker',
    artKey: 'smartSpeaker',
    recognized: {
      productTitle: 'Amazon Echo Dot Smart Speaker',
      category: 'Electronics',
      productType: 'Smart Speaker',
      brand: 'Amazon',
      model: 'Echo Dot',
      searchQueries: ['Echo Dot', 'Smart Speaker'],
    },
  },
  {
    id: 'scan-watch',
    label: 'Smartwatch',
    artKey: 'smartWatch',
    recognized: {
      productTitle: 'NoiseFit Twist Go Smartwatch',
      category: 'Shoes & Watches',
      productType: 'Smartwatch',
      brand: 'Noise',
      model: 'Twist Go',
      searchQueries: ['Smartwatch', 'Watch'],
    },
  },
  {
    id: 'scan-headphones',
    label: 'Headphones',
    artKey: 'headphones',
    recognized: {
      productTitle: 'Wireless Over-Ear Headphones',
      category: 'Electronics',
      productType: 'Headphones',
      searchQueries: ['Headphones', 'Audio'],
    },
  },
  {
    id: 'scan-shoe',
    label: 'Running Shoes',
    artKey: 'runningShoe',
    recognized: {
      productTitle: 'Red Running Shoes',
      category: 'Footwear',
      productType: 'Running Shoes',
      color: 'Red',
      targetAudience: 'Men',
      searchQueries: ['Running Shoes', 'Shoes'],
    },
  },
  {
    id: 'scan-mug',
    label: 'Coffee Mug',
    artKey: 'coffeeMug',
    recognized: {
      productTitle: 'Ceramic Coffee Mug',
      category: 'Home',
      productType: 'Coffee Mug',
      searchQueries: ['Coffee Mug', 'Mug'],
    },
  },
];
