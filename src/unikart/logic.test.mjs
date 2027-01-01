import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEM_CATEGORIES,
  buildWhatsAppUrl,
  filterItems,
  formatPriceText,
  isListingValid,
  validateSignup,
} from './logic.ts';

const baseItem = {
  id: '1',
  title: 'Casio Calculator',
  price: '800',
  rentPrice: '50',
  rentDuration: 'week',
  exchangeFor: 'Physics Book',
  category: 'Electronics',
  types: ['Sell'],
  description: 'Clean calculator',
  imageUrls: [],
  location: 'Hostel B',
  userId: 'u1',
  userName: 'Aarav',
  userEmail: 'a@b.edu',
  userPhone: '9876543210',
  timestamp: 0,
  sold: false,
};

test('ITEM_CATEGORIES matches UniKart CategoryData.kt verbatim', () => {
  assert.deepEqual(ITEM_CATEGORIES, [
    'Books',
    'Electronics',
    'Fashion',
    'Furniture',
    'Notes',
    'Sports',
    'Stationery',
    'Others',
  ]);
});

test('formatPriceText follows ItemCard.kt precedence (Sell > Rent > Exchange)', () => {
  assert.equal(formatPriceText({ ...baseItem, types: ['Sell', 'Rent'] }), '₹800');
  assert.equal(formatPriceText({ ...baseItem, types: ['Rent'] }), '₹50 / week');
  assert.equal(formatPriceText({ ...baseItem, types: ['Exchange'] }), 'For Physics Book');
  assert.equal(formatPriceText({ ...baseItem, types: [] }), '');
});

test('filterItems mirrors HomeViewModel search, category, type, and price range', () => {
  const list = [
    baseItem,
    { ...baseItem, id: '2', title: 'DBMS Notes', category: 'Notes', types: ['Exchange'], price: '', description: 'Clean handwritten notes' },
    { ...baseItem, id: '3', title: 'Study Table', category: 'Furniture', types: ['Sell'], price: '2500', description: 'Wood desk' },
  ];
  assert.deepEqual(
    filterItems(list, { searchQuery: 'handwritten', selectedCategory: '', selectedType: '', minPrice: 0, maxPrice: 10000 }).map((i) => i.id),
    ['2']
  );
  assert.deepEqual(
    filterItems(list, { searchQuery: '', selectedCategory: '', selectedType: 'Sell', minPrice: 1000, maxPrice: 5000 }).map((i) => i.id),
    ['3']
  );
  assert.deepEqual(
    filterItems(list, { searchQuery: '', selectedCategory: 'Notes', selectedType: 'Exchange', minPrice: 0, maxPrice: 1000 }).map((i) => i.id),
    ['2']
  );
});

test('isListingValid and validateSignup enforce Android validation rules', () => {
  assert.equal(
    isListingValid({ title: 'Book', price: '300', category: 'Books', phone: '9876543210', rentPrice: '', rentDuration: '', exchangeFor: '', types: ['Sell'] }),
    true
  );
  assert.equal(
    isListingValid({ title: 'Book', price: '300', category: 'Books', phone: '98765', rentPrice: '', rentDuration: '', exchangeFor: '', types: ['Sell'] }),
    false
  );
  assert.equal(
    isListingValid({ title: 'Drafter', price: '', category: 'Stationery', phone: '9876543210', rentPrice: '100', rentDuration: '', exchangeFor: '', types: ['Rent'] }),
    false
  );
  assert.equal(
    validateSignup({ userName: 'A', email: 'a@b.edu', password: '12345', confirmPassword: '12345' }),
    'Password must be at least 6 characters'
  );
  assert.equal(
    validateSignup({ userName: 'A', email: 'a@b.edu', password: 'secret', confirmPassword: 'wrong' }),
    'Passwords do not match'
  );
  assert.equal(
    validateSignup({ userName: 'A', email: 'a@b.edu', password: 'secret', confirmPassword: 'secret' }),
    null
  );
});

test('buildWhatsAppUrl encodes message and phone safely', () => {
  const url = buildWhatsAppUrl(baseItem);
  assert.ok(url?.startsWith('https://wa.me/9876543210?text='));
  assert.ok(url?.includes(encodeURIComponent('Casio Calculator')));
  assert.equal(buildWhatsAppUrl({ ...baseItem, userPhone: '' }), null);
});
