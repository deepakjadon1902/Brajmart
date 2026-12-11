import type { Product } from '@/types/product';
import { compareProductsByQuality } from '@/utils/productPresentation';

const spellingAliases = new Map<string, string>([
  ['pooja', 'puja'], ['poojan', 'puja'], ['पूजा', 'puja'],
  ['prasad', 'prasadam'], ['प्रसाद', 'prasadam'],
  ['kanti', 'kanthi'], ['कंठी', 'kanthi'],
  ['maala', 'mala'], ['malas', 'mala'], ['माला', 'mala'],
  ['laddoo', 'laddu'], ['ladoo', 'laddu'], ['लड्डू', 'laddu'],
  ['shringaar', 'shringar'], ['sringar', 'shringar'], ['श्रृंगार', 'shringar'],
  ['geeta', 'gita'], ['गीता', 'gita'], ['tulasi', 'tulsi'], ['तुलसी', 'tulsi'],
  ['prabhupad', 'prabhupada'], ['bhagwat', 'bhagavad'], ['भगवद्', 'bhagavad'],
]);

const relatedTerms = new Map([
  ['puja', ['dhoop', 'diya', 'deepak', 'incense', 'chandan', 'itra', 'attar', 'tilak', 'shringar']],
  ['gift', ['gifts', 'gifting', 'combo', 'hamper']],
  ['accessories', ['bracelet', 'locket', 'bag', 'japa', 'mala']],
]);

const words = (value: string) => (value.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [])
  .map((word) => spellingAliases.get(word) || word);

const makeSearchIndex = (products: readonly Product[]) => products.map((product) => {
  const title = words(product.name);
  return {
    product,
    title: title.join(' '),
    titleWords: new Set(title),
    catalogWords: new Set(words([
      product.slug, product.category, product.subcategory, product.badge, ...(product.tags || []),
      ...(product.attributes || []).flatMap(({ name, terms }) => [name, ...(terms || [])]),
    ].filter(Boolean).join(' '))),
    descriptionWords: new Set(words((product.description || '').replace(/<[^>]*>/g, ' '))),
    sku: (product.sku || '').trim().toLowerCase(),
  };
});

const searchIndexes = new WeakMap<readonly Product[], ReturnType<typeof makeSearchIndex>>();

const isOneTypoAway = (term: string, candidate: string) => {
  if (Math.abs(term.length - candidate.length) > 1 || !/^[a-z]+$/.test(candidate)) return false;
  let index = 0;
  while (index < term.length && term[index] === candidate[index]) index++;
  if (term.length === candidate.length) {
    return term.slice(index + 1) === candidate.slice(index + 1)
      || (term[index] === candidate[index + 1] && term[index + 1] === candidate[index]
        && term.slice(index + 2) === candidate.slice(index + 2));
  }
  const [shorter, longer] = term.length < candidate.length ? [term, candidate] : [candidate, term];
  return shorter.slice(index) === longer.slice(index + 1);
};

/** Search the current catalog, giving title matches priority over merchandising signals. */
export const rankProductSearch = (products: readonly Product[], query: string): Product[] => {
  const input = query.trim().toLowerCase().slice(0, 160);
  const normalizedQuery = words(input).slice(0, 12);
  const queryWords = [...new Set(normalizedQuery)];
  if (input.length < 2 || !queryWords.length) return [];
  const phrase = normalizedQuery.join(' ');
  const related = relatedTerms.get(phrase === 'puja items' ? 'puja' : phrase);
  const index = searchIndexes.get(products) ?? makeSearchIndex(products);
  searchIndexes.set(products, index);

  const matches = index.map((entry) => {
    if (entry.sku && entry.sku === input) return { product: entry.product, score: 1000 };
    let score = entry.title === phrase ? 160
      : (` ${entry.title} `.includes(` ${phrase} `) ? 40 : 0);
    let typos = 0;
    for (const term of queryWords) {
      if (entry.titleWords.has(term)) score += 16;
      else if (term.length >= 3 && [...entry.titleWords].some((word) => word.startsWith(term))) score += 10;
      else if (entry.catalogWords.has(term)) score += 7;
      else if (entry.descriptionWords.has(term)) score += 3;
      else if (typos === 0 && /^[a-z]{4,}$/.test(term)
        && [...entry.titleWords].some((word) => isOneTypoAway(term, word))) {
        typos += 1;
        score += 1;
      } else {
        const relatedMatch = related?.some((word) => entry.titleWords.has(word));
        return { product: entry.product, score: relatedMatch ? 1 : 0 };
      }
    }
    return { product: entry.product, score };
  });

  return matches.filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || compareProductsByQuality(a.product, b.product))
    .map(({ product }) => product);
};
