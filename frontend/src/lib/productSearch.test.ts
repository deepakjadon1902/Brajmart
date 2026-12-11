import { expect, it } from 'vitest';
import { rankProductSearch } from './productSearch';
import type { Product } from '@/types/product';

const product = (id: string, name: string, data: Partial<Product> = {}): Product => ({
  id,
  name,
  slug: name.toLowerCase().replace(/ /g, '-'),
  price: 199,
  image: '',
  category: 'Accessories',
  rating: 0,
  reviewCount: 0,
  inStock: true,
  ...data,
});

it('ranks relevant titles above popular description-only matches', () => {
  const bag = product('1', 'Chanting Bead Bag', { description: 'Keep a Tulsi Mala inside', reviewCount: 500 });
  const mala = product('2', 'Tulsi Mala');
  const products = [bag, mala];
  expect(rankProductSearch(products, 'Tulsi Mala')).toEqual([mala, bag]);
  expect(rankProductSearch(products, 'mala tulsi')).toEqual([mala, bag]);
});

it('matches common transliterations, Hindi terms and a single adjacent-key transposition', () => {
  const mala = product('1', 'Tulsi Kanthi Mala');
  const unrelated = product('2', 'Copper Prayer Bell');
  for (const query of ['तुलसी माला', 'Tulasi Kanti Maala', 'tusli mala']) {
    expect(rankProductSearch([unrelated, mala], query)).toEqual([mala]);
  }
  expect(rankProductSearch([unrelated, mala], 'tusli maaal')).toEqual([]);
});

it('looks up exact SKUs and keeps availability as the tiebreaker', () => {
  const unavailable = product('1', 'Tulsi Mala', { sku: 'BM-0042', inStock: false });
  const stocked = product('2', 'Tulsi Mala', { sku: 'BM-0064' });
  const products = [unavailable, stocked];
  expect(rankProductSearch(products, 'bm-0042')).toEqual([unavailable]);
  expect(rankProductSearch(products, 'tulsi mala')).toEqual([stocked, unavailable]);
  expect(rankProductSearch(products, '  ')).toEqual([]);
});
