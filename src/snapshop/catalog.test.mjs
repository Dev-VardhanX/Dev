import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySortAndFilters,
  buildMerchantSearchUrl,
  cleanMerchantUrl,
  generateSearchQueries,
  isGoogleUrl,
  matchesPriceRange,
  parseNumericPrice,
  resolveDirectMerchantUrl,
  unwrapGoogleUrl,
} from './catalog.ts';

test('parseNumericPrice strips INR currency symbols and commas', () => {
  assert.equal(parseNumericPrice('₹5,499'), 5499);
  assert.equal(parseNumericPrice('₹1,299.50'), 1299.5);
  assert.equal(parseNumericPrice(''), 0);
  assert.equal(parseNumericPrice('Check Deal'), 0);
});

test('generateSearchQueries mirrors ProductSearchQueryTest.kt', () => {
  const q1 = generateSearchQueries({
    productTitle: 'Apple AirPods Pro (2nd Generation)',
    brand: 'Apple',
    model: 'AirPods Pro 2',
    searchQueries: [
      'Apple AirPods Pro 2nd Gen',
      'Apple AirPods Pro 2',
      'Apple Wireless Earbuds',
    ],
  });
  assert.equal(q1[0], 'Apple AirPods Pro 2nd Gen');
  assert.equal(q1[1], 'Apple AirPods Pro 2');

  const q2 = generateSearchQueries({
    brand: 'Logitech',
    model: 'Logitech MX Master 3S',
    productType: 'Wireless Mouse',
  });
  assert.ok(!q2[0].includes('Logitech Logitech'));
  assert.ok(q2[0].includes('Logitech MX Master 3S'));

  const q3 = generateSearchQueries({
    category: 'Fashion',
    productType: 'Denim Jacket',
    color: 'Blue',
    targetAudience: 'Men',
  });
  assert.ok(q3[0].includes('Men'));
  assert.ok(q3[0].includes('Denim Jacket'));

  const q4 = generateSearchQueries({
    searchQueries: ['Nike Nike Running Shoes Shoes'],
  });
  assert.equal(q4[0], 'Nike Running Shoes');
});

test('MerchantUrlResolver mirrors MerchantUrlResolverTest.kt', () => {
  const googleUrl =
    'https://www.google.com/url?url=https%3A%2F%2Fwww.flipkart.com%2Fapple-iphone-15-black-128-gb%2Fp%2Fitm6ac6485515ae4%3Fpid%3DMOBGTAGPTB3VS24W&rct=j&q=&esrc=s&ved=2ah';
  const unwrapped = unwrapGoogleUrl(googleUrl);
  assert.equal(
    unwrapped,
    'https://www.flipkart.com/apple-iphone-15-black-128-gb/p/itm6ac6485515ae4?pid=MOBGTAGPTB3VS24W'
  );

  const adUrl =
    'https://www.google.com/aclk?sa=l&sig=AOD&adurl=https%3A%2F%2Fwww.flipkart.com%2Fmotorola-g85-5g%2Fp%2Fitm0d440';
  assert.equal(
    unwrapGoogleUrl(adUrl),
    'https://www.flipkart.com/motorola-g85-5g/p/itm0d440'
  );

  const searchUrl = 'https://www.google.com/search?q=flipkart+phone+deals';
  assert.equal(unwrapGoogleUrl(searchUrl), searchUrl);

  const doubleEncoded =
    'https://www.google.com/url?url=https%253A%252F%252Fwww.flipkart.com%252Fitem-abc';
  assert.equal(unwrapGoogleUrl(doubleEncoded), 'https://www.flipkart.com/item-abc');

  const regional =
    'https://www.google.co.in/url?url=https%3A%2F%2Fwww.flipkart.com%2Fitem-123';
  assert.equal(unwrapGoogleUrl(regional), 'https://www.flipkart.com/item-123');

  assert.equal(
    cleanMerchantUrl('https://www.flipkart.com/product/123?pid=XYZ&rct=j&ved=0ah&opi=899'),
    'https://www.flipkart.com/product/123?pid=XYZ'
  );

  const shoppingFallback = resolveDirectMerchantUrl(
    'https://www.google.com/shopping/product/123456789?gl=in&hl=en',
    'Flipkart',
    'Nothing Phone (2a) (Black, 128 GB)'
  );
  assert.ok(shoppingFallback?.startsWith('https://www.flipkart.com/search?q='));
  assert.ok(shoppingFallback?.includes('Nothing+Phone'));

  assert.equal(
    buildMerchantSearchUrl('Croma', 'Sony Bravia TV'),
    'https://www.croma.com/searchB?q=Sony+Bravia+TV'
  );
  assert.equal(
    buildMerchantSearchUrl('samsung.com', 'Galaxy Tab S9'),
    'https://www.samsung.com/search?q=Galaxy+Tab+S9'
  );

  assert.equal(unwrapGoogleUrl(null), null);
  assert.equal(isGoogleUrl('not a url ://'), false);
});

test('PriceRangeFilter and applySortAndFilters match SnapShop logic', () => {
  assert.equal(matchesPriceRange('UNDER_1000', 999), true);
  assert.equal(matchesPriceRange('UNDER_1000', 1000), false);
  assert.equal(matchesPriceRange('FROM_1000_TO_5000', 1000), true);
  assert.equal(matchesPriceRange('FROM_1000_TO_5000', 5000), false);
  assert.equal(matchesPriceRange('OVER_10000', 10000), true);

  const sample = [
    { id: 'a', title: 'A', price: '₹5,499', source: 'Amazon.in', imageUrl: '', buyUrl: '', rating: 4.7, reviewsCount: 10, category: 'Electronics', keywords: [] },
    { id: 'b', title: 'B', price: '₹899', source: 'Flipkart', imageUrl: '', buyUrl: '', rating: 4.1, reviewsCount: 5, category: 'Home', keywords: [] },
    { id: 'c', title: 'C', price: '₹1,798', source: 'Amazon.in', imageUrl: '', buyUrl: '', rating: 4.4, reviewsCount: 8, category: 'Watches', keywords: [] },
  ];

  const sortedLow = applySortAndFilters(sample, 'PRICE_LOW_HIGH', {
    minRating: 0,
    merchant: null,
    priceRange: 'ALL',
  });
  assert.deepEqual(sortedLow.map((p) => p.id), ['b', 'c', 'a']);

  const filtered = applySortAndFilters(sample, 'RATING', {
    minRating: 4.4,
    merchant: 'Amazon',
    priceRange: 'FROM_1000_TO_5000',
  });
  assert.deepEqual(filtered.map((p) => p.id), ['c']);
});
