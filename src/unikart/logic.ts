/**
 * Pure TypeScript port of UniKart's data model, category constants,
 * HomeViewModel filtering, ItemCard price formatter, AddItem / SignUp
 * form validators, and WhatsApp deep-link builder.
 * Uses plain types (no TS enums) so Node 24 runs tests directly.
 */

export const ITEM_CATEGORIES = [
  'Books',
  'Electronics',
  'Fashion',
  'Furniture',
  'Notes',
  'Sports',
  'Stationery',
  'Others',
] as const;

export const LISTING_TYPES = ['Sell', 'Rent', 'Exchange'] as const;

export interface CampusItem {
  id: string;
  title: string;
  price: string;
  category: string;
  types: string[];
  description: string;
  imageUrls: string[];
  location: string;
  userId: string;
  userName: string;
  userEmail: string;
  timestamp: number;
  userPhone: string;
  sold: boolean;
  rentPrice: string;
  rentDuration: string;
  exchangeFor: string;
}

export interface ItemFilterCriteria {
  searchQuery: string;
  selectedCategory: string;
  selectedType: string;
  minPrice: number;
  maxPrice: number;
}

// Mirrors ItemCard.kt priceText calculation
export function formatPriceText(item: CampusItem): string {
  if (item.types.includes('Sell')) return `₹${item.price}`;
  if (item.types.includes('Rent')) return `₹${item.rentPrice} / ${item.rentDuration}`;
  if (item.types.includes('Exchange')) return `For ${item.exchangeFor}`;
  return '';
}

// Mirrors HomeViewModel.kt displayPrice & filter logic
export function getDisplayPrice(item: CampusItem): number {
  if (item.types.includes('Sell')) {
    const n = Number.parseFloat(item.price);
    return Number.isFinite(n) ? n : 0;
  }
  if (item.types.includes('Rent')) {
    const n = Number.parseFloat(item.rentPrice);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function filterItems(items: CampusItem[], criteria: ItemFilterCriteria): CampusItem[] {
  const q = criteria.searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);
    const matchesCategory =
      !criteria.selectedCategory || item.category === criteria.selectedCategory;
    const matchesType =
      !criteria.selectedType || item.types.includes(criteria.selectedType);
    const price = getDisplayPrice(item);
    const matchesPrice = price >= criteria.minPrice && price <= criteria.maxPrice;
    return matchesSearch && matchesCategory && matchesType && matchesPrice;
  });
}

export interface ListingDraft {
  title: string;
  price: string;
  category: string;
  phone: string;
  rentPrice: string;
  rentDuration: string;
  exchangeFor: string;
  types: string[];
}

// Mirrors AddItemScreen.kt isValid check
export function isListingValid(draft: ListingDraft): boolean {
  const hasBase =
    draft.title.trim().length > 0 &&
    draft.category.trim().length > 0 &&
    /^\d{10}$/.test(draft.phone.trim());
  if (!hasBase) return false;
  if (draft.types.includes('Sell')) return draft.price.trim().length > 0;
  if (draft.types.includes('Rent')) {
    return draft.rentPrice.trim().length > 0 && draft.rentDuration.trim().length > 0;
  }
  if (draft.types.includes('Exchange')) return draft.exchangeFor.trim().length > 0;
  return false;
}

// Mirrors SignUpScreen.kt localError check
export function validateSignup(input: {
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): string | null {
  if (!input.userName.trim()) return 'Username cannot be empty';
  if (!input.email.trim()) return 'Email cannot be empty';
  if (!input.password.trim()) return 'Password cannot be empty';
  if (!input.confirmPassword.trim()) return 'Please confirm your password';
  if (input.password !== input.confirmPassword) return 'Passwords do not match';
  if (input.password.length < 6) return 'Password must be at least 6 characters';
  return null;
}

// Mirrors ItemDetailScreen.kt WhatsApp deep-link builder
export function buildWhatsAppUrl(item: Pick<CampusItem, 'userPhone' | 'userName' | 'title'>): string | null {
  const phone = item.userPhone.trim();
  if (!phone) return null;
  const message = `Hi ${item.userName}, I'm interested in your item "${item.title}". Is it still available?`;
  return `https://wa.me/${encodeURIComponent(phone)}?text=${encodeURIComponent(message)}`;
}

export const DEMO_USER = {
  uid: 'demo-student-01',
  displayName: 'Aarav Sharma (Demo)',
  email: 'aarav.campus@example.edu',
};

export function createSeedItems(art: Record<string, string>): CampusItem[] {
  const now = Date.now();
  return [
    {
      id: 'uk-calc',
      title: 'Casio fx-991CW Scientific Calculator',
      price: '850',
      rentPrice: '60',
      rentDuration: 'week',
      category: 'Electronics',
      types: ['Sell', 'Rent'],
      description: 'Clean ClassWiz calculator used for one semester. Solar + battery both working, cover included.',
      imageUrls: [art.calculator, art.deskSetup],
      location: 'Hostel B · Block 2',
      userId: DEMO_USER.uid,
      userName: DEMO_USER.displayName,
      userEmail: DEMO_USER.email,
      userPhone: '9876501001',
      timestamp: now - 3600_000 * 2,
      sold: false,
      exchangeFor: '',
    },
    {
      id: 'uk-clrs',
      title: 'Introduction to Algorithms (CLRS 4th Ed.)',
      price: '1200',
      rentPrice: '150',
      rentDuration: 'month',
      category: 'Books',
      types: ['Sell', 'Rent'],
      description: 'Paperback copy with clean margins and zero torn pages. Great for DSA & placements.',
      imageUrls: [art.textbook],
      location: 'Central Library Gate',
      userId: 'student-priya',
      userName: 'Priya Nair',
      userEmail: 'priya.demo@example.edu',
      userPhone: '9876501002',
      timestamp: now - 3600_000 * 5,
      sold: false,
      exchangeFor: '',
    },
    {
      id: 'uk-notes',
      title: '4th Sem DBMS & OS Handwritten Notes',
      price: '',
      rentPrice: '',
      rentDuration: '',
      category: 'Notes',
      types: ['Exchange'],
      description: 'Neat spiral-bound notes with solved PYQs from 2022–2025.',
      imageUrls: [art.notes],
      location: 'Academic Block C',
      userId: 'student-rohan',
      userName: 'Rohan Mehta',
      userEmail: 'rohan.demo@example.edu',
      userPhone: '9876501003',
      timestamp: now - 3600_000 * 8,
      sold: false,
      exchangeFor: '5th Sem Computer Networks Notes',
    },
    {
      id: 'uk-drafter',
      title: 'Omega Mini Drafter + Sheet Tube',
      price: '',
      rentPrice: '120',
      rentDuration: 'month',
      category: 'Stationery',
      types: ['Rent'],
      description: 'Smooth clamp & scale markings intact. Comes with black roll-up sheet holder.',
      imageUrls: [art.drafter],
      location: 'Workshop Canteen',
      userId: 'student-kavya',
      userName: 'Kavya Rao',
      userEmail: 'kavya.demo@example.edu',
      userPhone: '9876501004',
      timestamp: now - 3600_000 * 14,
      sold: false,
      exchangeFor: '',
    },
    {
      id: 'uk-racket',
      title: 'Yonex Astrox Badminton Racquet',
      price: '1650',
      rentPrice: '',
      rentDuration: '',
      category: 'Sports',
      types: ['Sell'],
      description: 'Lightweight carbon frame strung at 24 lbs. Includes padded Yonex zip cover.',
      imageUrls: [art.racket],
      location: 'Sports Complex',
      userId: 'student-dev',
      userName: 'Kabir Verma',
      userEmail: 'kabir.demo@example.edu',
      userPhone: '9876501005',
      timestamp: now - 3600_000 * 18,
      sold: false,
      exchangeFor: '',
    },
    {
      id: 'uk-desk',
      title: 'Foldable Wooden Study Table',
      price: '1100',
      rentPrice: '',
      rentDuration: '',
      category: 'Furniture',
      types: ['Sell'],
      description: 'Compact hostel study table with cup slot & tablet stand. No wobble.',
      imageUrls: [art.table],
      location: 'Hostel A · Room 204',
      userId: DEMO_USER.uid,
      userName: DEMO_USER.displayName,
      userEmail: DEMO_USER.email,
      userPhone: '9876501001',
      timestamp: now - 3600_000 * 24,
      sold: true,
      exchangeFor: '',
    },
    {
      id: 'uk-labcoat',
      title: 'White Chemistry Lab Coat (Size M)',
      price: '320',
      rentPrice: '40',
      rentDuration: 'week',
      category: 'Fashion',
      types: ['Sell', 'Rent'],
      description: 'Cotton lab coat worn for one semester, freshly laundered.',
      imageUrls: [art.labCoat],
      location: 'Science Block Lawn',
      userId: 'student-ananya',
      userName: 'Ananya Gupta',
      userEmail: 'ananya.demo@example.edu',
      userPhone: '9876501006',
      timestamp: now - 3600_000 * 30,
      sold: false,
      exchangeFor: '',
    },
    {
      id: 'uk-kettle',
      title: 'Hostel Electric Kettle 1.2L Steel',
      price: '550',
      rentPrice: '',
      rentDuration: '',
      category: 'Others',
      types: ['Sell'],
      description: 'Boils water in 2 minutes, auto-cutoff works cleanly. Moving out sale.',
      imageUrls: [art.kettle],
      location: 'Gate 2 Pickup',
      userId: 'student-vikas',
      userName: 'Vikas Joshi',
      userEmail: 'vikas.demo@example.edu',
      userPhone: '9876501007',
      timestamp: now - 3600_000 * 42,
      sold: false,
      exchangeFor: '',
    },
  ];
}
