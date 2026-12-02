import { cleanMetaText } from '@/lib/seo';

type CategoryCopy = {
  heading: string;
  title: string;
  description: string;
  intro: string;
};

const categoryCopy: Record<string, CategoryCopy> = {
  'brajmart-special': {
    heading: 'BrajMart Special Collection',
    title: 'BrajMart Special Collection | Devotional Gifts & Seva Essentials',
    description: 'Browse BrajMart special picks for devotional gifting, worship and home mandir use.',
    intro: 'Browse products grouped in BrajMart Special, including devotional gifts and home mandir items.',
  },
  books: {
    heading: 'Spiritual Books',
    title: 'Spiritual Books Online | Bhagavad Gita, Bhajan Books & Devotional Reading',
    description: 'Browse spiritual books, Bhagavad Gita titles, bhajan books and other devotional reading in the BrajMart catalog.',
    intro: 'Explore Bhagavad Gita titles, Prabhupada books, bhajan books and other reading listed in the Books category.',
  },
  accessories: {
    heading: 'Devotional Accessories',
    title: 'Devotional Accessories | Tulsi Mala, Japa Mala & Spiritual Essentials',
    description: 'Browse devotional accessories including mala, bead bags, tilak and other items listed in BrajMart’s catalog.',
    intro: 'Browse japa malas, kanthi malas, bead bags, tilak and other products grouped in Accessories.',
  },
  clothing: {
    heading: 'Devotional Clothing',
    title: 'Devotional Clothing | Traditional Wear & Deity Vastra | BrajMart',
    description: 'Browse clothing and deity dress listings grouped in BrajMart’s devotional clothing collection.',
    intro: 'Explore the Prabhuji Wear, Mataji Wear and Kids Wear sections in BrajMart’s Clothing collection.',
  },
  groceries: {
    heading: 'Groceries',
    title: 'Satvik Groceries | Fasting Foods & Bhog Ingredients | BrajMart',
    description: 'Browse grocery listings including satvik staples, fasting products and other catalog items.',
    intro: 'Browse Satvik Staples, Ekadashi and fasting items, and other products grouped under Groceries.',
  },
  'idols-shringar': {
    heading: 'Idols & Shringar',
    title: 'Deity Idols, Dresses & Shringar | BrajMart',
    description: 'Browse deity idols, dresses, ornaments and shringar items listed in BrajMart’s catalog.',
    intro: 'Explore deity idols, deity dresses, ornaments and jewelry in the Idols & Shringar collection.',
  },
  'incense-pooja': {
    heading: 'Incense & Pooja Items',
    title: 'Pooja Items, Incense & Dhoop | BrajMart',
    description: 'Browse incense, dhoop, pooja samagri, vessels and diyas listed in BrajMart’s catalog.',
    intro: 'Browse incense and dhoop, pooja samagri, vessels and diyas grouped in this collection.',
  },
  'incense-pooja-items': {
    heading: 'Incense & Pooja Items',
    title: 'Pooja Items, Incense & Dhoop | BrajMart',
    description: 'Browse incense, dhoop, pooja samagri, vessels and diyas listed in BrajMart’s catalog.',
    intro: 'Browse incense and dhoop, pooja samagri, vessels and diyas grouped in this collection.',
  },
  prasadam: {
    heading: 'Prasadam',
    title: 'Prasadam & Devotional Offerings | BrajMart',
    description: 'Browse products listed in BrajMart’s prasadam collection. Review each listing for item details and availability.',
    intro: 'Browse products grouped in the Prasadam collection and review each listing for its details.',
  },
};

type SubcategoryCopy = CategoryCopy;

const subcategoryCopy: Record<string, SubcategoryCopy> = {
  'books/prabhupada-books-hindi': {
    heading: 'Prabhupada Books (Hindi)',
    title: 'Prabhupada Books in Hindi | Spiritual Books | BrajMart',
    description: 'Browse Hindi-language titles listed in the Prabhupada Books section of BrajMart’s Books collection.',
    intro: 'Browse titles grouped under Prabhupada Books (Hindi). Check individual listings for edition and language details.',
  },
  'books/prabhupada-books-english': {
    heading: 'Prabhupada Books (English)',
    title: 'Prabhupada Books in English | Spiritual Books | BrajMart',
    description: 'Browse English-language titles listed in the Prabhupada Books section of BrajMart’s Books collection.',
    intro: 'Browse titles grouped under Prabhupada Books (English). Check individual listings for edition and language details.',
  },
  'books/bhagavad-gita': {
    heading: 'Bhagavad Gita Books',
    title: 'Bhagavad Gita Books | BrajMart Spiritual Books',
    description: 'Browse Bhagavad Gita books listed in BrajMart’s spiritual books collection.',
    intro: 'Explore the Bhagavad Gita titles grouped in this section of BrajMart’s Books collection.',
  },
  'books/other-author': {
    heading: 'Books by Other Authors',
    title: 'Books by Other Authors | BrajMart Spiritual Books',
    description: 'Browse titles grouped under Other Author in BrajMart’s Books category.',
    intro: 'Browse the titles grouped in the Other Author section and review each listing for details.',
  },
  'books/big-books': {
    heading: 'Big Books',
    title: 'Big Books Collection | BrajMart Spiritual Books',
    description: 'Browse the titles grouped in the Big Books section of BrajMart’s Books category.',
    intro: 'Explore titles grouped under Big Books. Review individual listings for their descriptions and formats.',
  },
  'prasadam/iskcon-prasadam': {
    heading: 'ISKCON Prasadam',
    title: 'ISKCON Prasadam | BrajMart Prasadam Collection',
    description: 'Browse listings grouped under ISKCON Prasadam in BrajMart’s Prasadam collection.',
    intro: 'Browse the products grouped under ISKCON Prasadam and review each listing for details and availability.',
  },
  'prasadam/banke-bihari-prasadam': {
    heading: 'Banke Bihari Prasadam',
    title: 'Banke Bihari Prasadam | BrajMart Prasadam Collection',
    description: 'Browse listings grouped under Banke Bihari Prasadam in BrajMart’s Prasadam collection.',
    intro: 'Browse the section grouped under Banke Bihari Prasadam and review each listing for product details.',
  },
  'prasadam/radha-raman-prasadam': {
    heading: 'Radha Raman Prasadam',
    title: 'Radha Raman Prasadam | BrajMart Prasadam Collection',
    description: 'Browse listings grouped under Radha Raman Prasadam in BrajMart’s Prasadam collection.',
    intro: 'Browse listings grouped under Radha Raman Prasadam and review each item page for its details.',
  },
  'prasadam/sapt-devalay-prasadam': {
    heading: 'Sapt Devalay Prasadam',
    title: 'Sapt Devalay Prasadam | BrajMart Prasadam Collection',
    description: 'Browse listings grouped under Sapt Devalay Prasadam in BrajMart’s Prasadam collection.',
    intro: 'Browse listings grouped under Sapt Devalay Prasadam and review each item page for its details.',
  },
  'accessories/kanthi-mala': {
    heading: 'Kanthi Mala',
    title: 'Kanthi Mala | BrajMart Devotional Accessories',
    description: 'Browse Kanthi Mala listings in BrajMart’s Accessories collection.',
    intro: 'Explore the Kanthi Mala listings grouped in the Accessories collection.',
  },
  'accessories/japa-mala': {
    heading: 'Japa Mala',
    title: 'Japa Mala | BrajMart Devotional Accessories',
    description: 'Browse Japa Mala listings in BrajMart’s Accessories collection.',
    intro: 'Explore Japa Mala listings grouped in Accessories and check each product page for its details.',
  },
  'accessories/bead-bag': {
    heading: 'Bead Bags',
    title: 'Bead Bags | BrajMart Devotional Accessories',
    description: 'Browse bead bags listed in BrajMart’s Accessories collection.',
    intro: 'Browse the Bead Bag section of Accessories and review each product page for details.',
  },
  'accessories/tilak': {
    heading: 'Tilak',
    title: 'Tilak Products | BrajMart Devotional Accessories',
    description: 'Browse products grouped under Tilak in BrajMart’s Accessories collection.',
    intro: 'Explore the Tilak listings grouped in the Accessories collection.',
  },
  'accessories/key-chain': {
    heading: 'Key Chains',
    title: 'Key Chains | BrajMart Devotional Accessories',
    description: 'Browse key chains listed in BrajMart’s Accessories collection.',
    intro: 'Browse key chains grouped in Accessories and review the item pages for their details.',
  },
  'accessories/bangles': {
    heading: 'Bangles',
    title: 'Bangles | BrajMart Devotional Accessories',
    description: 'Browse bangles listed in BrajMart’s Accessories collection.',
    intro: 'Explore the Bangles section of Accessories and check each listing for details.',
  },
  'accessories/toys': {
    heading: 'Toys',
    title: 'Toys | BrajMart Devotional Accessories',
    description: 'Browse toys grouped in BrajMart’s Accessories collection.',
    intro: 'Browse the Toys section of Accessories and review each listing for its details.',
  },
  'clothing/prabhuji-wear': {
    heading: 'Prabhuji Wear',
    title: 'Prabhuji Wear | BrajMart Clothing',
    description: 'Browse products grouped under Prabhuji Wear in BrajMart’s Clothing category.',
    intro: 'Explore the Prabhuji Wear section and check product listings for item-specific details.',
  },
  'clothing/mataji-wear': {
    heading: 'Mataji Wear',
    title: 'Mataji Wear | BrajMart Clothing',
    description: 'Browse products grouped under Mataji Wear in BrajMart’s Clothing category.',
    intro: 'Browse the Mataji Wear section and review the catalog listing status and product details.',
  },
  'clothing/kids-wear': {
    heading: 'Kids Wear',
    title: 'Kids Wear | BrajMart Clothing',
    description: 'Browse products grouped under Kids Wear in BrajMart’s Clothing category.',
    intro: 'Explore Kids Wear listings and review each product page for its item-specific details.',
  },
  'groceries/satvik-staples': {
    heading: 'Satvik Staples',
    title: 'Satvik Staples | BrajMart Groceries',
    description: 'Browse grocery products grouped under Satvik Staples in the BrajMart catalog.',
    intro: 'Explore the Satvik Staples section and check each listing for its product details.',
  },
  'groceries/ekadashi-fasting': {
    heading: 'Ekadashi & Fasting',
    title: 'Ekadashi & Fasting Products | BrajMart Groceries',
    description: 'Browse products grouped under Ekadashi & Fasting in BrajMart’s Groceries category.',
    intro: 'Browse the Ekadashi & Fasting section and check the current catalog listing status.',
  },
  'groceries/health-wellness': {
    heading: 'Health & Wellness',
    title: 'Health & Wellness Collection | BrajMart Groceries',
    description: 'Browse grocery listings grouped under Health & Wellness in BrajMart’s catalog. Review individual descriptions and labels.',
    intro: 'Explore listings in the Health & Wellness section and review each product page for its stated details.',
  },
  'idols-shringar/deity-idols': {
    heading: 'Deity Idols',
    title: 'Deity Idols | BrajMart Idols & Shringar',
    description: 'Browse deity idols listed in BrajMart’s Idols & Shringar collection.',
    intro: 'Explore deity idol listings grouped in Idols & Shringar and check each page for item details.',
  },
  'idols-shringar/deity-dresses': {
    heading: 'Deity Dresses',
    title: 'Deity Dresses | BrajMart Idols & Shringar',
    description: 'Browse deity dress listings in BrajMart’s Idols & Shringar collection.',
    intro: 'Browse deity dresses grouped in Idols & Shringar and review each listing for its details.',
  },
  'idols-shringar/ornaments-jewelry': {
    heading: 'Ornaments & Jewelry',
    title: 'Deity Ornaments & Jewelry | BrajMart',
    description: 'Browse ornaments and jewelry grouped in BrajMart’s Idols & Shringar collection.',
    intro: 'Explore ornaments and jewelry listings grouped under Idols & Shringar.',
  },
  'incense-pooja-items/incense-dhoop': {
    heading: 'Incense & Dhoop',
    title: 'Incense & Dhoop | BrajMart Pooja Items',
    description: 'Browse incense and dhoop listings in BrajMart’s Incense & Pooja Items collection.',
    intro: 'Explore incense and dhoop products grouped in this Pooja Items section.',
  },
  'incense-pooja-items/pooja-samagri': {
    heading: 'Pooja Samagri',
    title: 'Pooja Samagri | BrajMart Pooja Items',
    description: 'Browse pooja samagri listings grouped in BrajMart’s Incense & Pooja Items collection.',
    intro: 'Explore the Pooja Samagri section and review individual listings for their details.',
  },
  'incense-pooja-items/pooja-vessels-diya-s': {
    heading: 'Pooja Vessels & Diyas',
    title: 'Pooja Vessels & Diyas | BrajMart',
    description: 'Browse pooja vessels and diya listings in BrajMart’s Incense & Pooja Items collection.',
    intro: 'Explore pooja vessels and diyas grouped in this collection and check each item page for details.',
  },
};

const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

export const categorySeo = (categoryName: string, subcategoryName = '') => {
  const category = cleanMetaText(categoryName || 'Devotional Products', 80);
  const subcategory = cleanMetaText(subcategoryName || '', 80);
  const key = slugify(category);
  const copy = categoryCopy[key];
  const subCopy = subcategory ? subcategoryCopy[`${key}/${slugify(subcategory)}`] : undefined;
  const pageTitle = subcategory ? `${subcategory} | ${category}` : category;
  const title = subCopy?.title || (subcategory
    ? `${subcategory} | ${category} Collection | BrajMart`
    : copy?.title || `${category} | Devotional Products | BrajMart`);
  const description = subCopy?.description || (subcategory
    ? `Browse listings grouped under ${subcategory} in BrajMart’s ${category} collection. Review each product page for its details.`
    : copy?.description || `Browse products grouped in BrajMart’s ${category} collection and review each listing for its details.`);
  const pageDescription = subCopy?.intro || (subcategory
    ? `Explore the ${subcategory} section of ${category} and review individual listings for details.`
    : copy?.intro || `Browse products grouped in the ${category} category and review individual listings for details.`);

  return {
    pageTitle,
    metaTitle: cleanMetaText(title, 120),
    metaDescription: cleanMetaText(description, 220),
    description: cleanMetaText(pageDescription, 210),
    heading: subCopy?.heading || (subcategory ? subcategory : copy?.heading || category),
  };
};
