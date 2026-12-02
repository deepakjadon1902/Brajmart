import { Link, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Star, Heart, ShoppingCart, Truck, Shield, RotateCcw, ChevronRight, Minus, Plus, Zap, PackageCheck, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useProductStore } from '@/store/productStore';
import type { Product } from '@/types/product';
import { useCartStore } from '@/store/cartStore';
import { preloadCartDrawer } from '@/components/cart/lazyCartDrawer';
import { useWishlistStore } from '@/store/wishlistStore';
import { useSettingsStore } from '@/store/settingsStore';
import { formatPrice } from '@/utils/formatPrice';
import { toSquareImageUrl } from '@/utils/image';
import { toast } from 'sonner';
import ProductCarousel from '@/components/product/ProductCarousel';
import ProductReviews from '@/components/reviews/ProductReviews';
import SectionHeader from '@/components/ui/SectionHeader';
import CatalogLoadError from '@/components/ui/CatalogLoadError';
import AnnouncementBar from '@/components/layout/AnnouncementBar';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import SEO from '@/components/seo/SEO';
import { SITE_NAME, SITE_URL, breadcrumbSchema } from '@/lib/seo';
import { categoryToSlug } from '@/store/productStore';
import { getInitialData } from '@/lib/initialData';
import { productToMetaPixelParams, trackMetaPixelEvent } from '@/lib/metaPixel';
import { productToGoogleCommerceItem } from '@/lib/googleCommerce';
import { fetchProductRecommendations, RecommendationSection } from '@/lib/api';
import {
  getAvailableQuantity,
  getValidDiscountPercent,
  getValidMrp,
  getValidSavings,
  hasReviewRating,
  isProductPurchasable,
} from '@/utils/productPresentation';

const absoluteUrl = (value: string) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (typeof window === 'undefined') return `${SITE_URL}${raw.startsWith('/') ? raw : `/${raw}`}`;
  return new URL(raw.startsWith('/') ? raw : `/${raw}`, window.location.origin).toString();
};

const toSchemaPrice = (value: number) => {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount.toFixed(2);
};

const positiveNumber = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const cleanText = (value?: string) =>
  String(value || '')
    .replaceAll(String.fromCharCode(0), '')
    .replace(/\s+/g, ' ')
    .trim();

const getDuplicateProductPeers = (
  product: Product,
  catalog: Product[],
  field: 'description' | 'metaDescription',
) => {
  const value = cleanText(product[field]);
  if (!value) return [];
  return catalog.filter((candidate) =>
    candidate.id !== product.id && cleanText(candidate[field]) === value
  );
};

const getDistinctiveProductNameSuffix = (product: Product, peers: Product[]) => {
  const names = [product, ...peers].map((item) => cleanText(item.name));
  if (names.length < 2) return '';

  const shortestNameLength = Math.min(...names.map((name) => name.length));
  let sharedPrefixLength = 0;
  while (
    sharedPrefixLength < shortestNameLength &&
    names.every((name) => name[sharedPrefixLength] === names[0][sharedPrefixLength])
  ) {
    sharedPrefixLength += 1;
  }

  const suffixes = names.map((name) => name.slice(sharedPrefixLength).replace(/^[\s–—:|/-]+/, '').trim());
  const numberWords: Record<string, string> = {
    zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5',
    six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  };
  const normalizeVariant = (value: string) => value.toLowerCase()
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (word) => numberWords[word])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const normalizedSuffixes = suffixes.map(normalizeVariant);
  if (
    suffixes.every(Boolean) &&
    new Set(normalizedSuffixes).size === suffixes.length
  ) return suffixes[0];
  return '';
};

const describeVerifiedVariant = (label: string) => {
  if (!label) return '';
  const isPackSize = /^\d+(?:[.,]\d+)?\s*(?:kg|kgs|g|gm|gms|gram|grams|ml|l|lt|ltr|litre|litres|liter|liters)$/i.test(label);
  return isPackSize ? `Pack size listed: ${label}.` : `Variant listed: ${label}.`;
};

const getProductTitleText = (product: Product) => {
  const savedTitle = cleanText(product.metaTitle || '');
  if (!savedTitle) return cleanText(product.name);
  if (!/(?:\.{3}|…)$/.test(savedTitle)) return savedTitle;

  const savedPrefix = savedTitle.replace(/(?:\.{3}|…)+$/, '').trim();
  const fullName = cleanText(product.name);
  if (!savedPrefix || !fullName.startsWith(savedPrefix)) return fullName;

  const nextCharacter = fullName.slice(savedPrefix.length, savedPrefix.length + 1);
  const completeWordBoundary = !nextCharacter || /[\s\p{P}]/u.test(nextCharacter);
  const completePrefix = completeWordBoundary
    ? savedPrefix
    : savedPrefix.slice(0, savedPrefix.lastIndexOf(' '));
  return completePrefix.replace(/[\s|–—:,&/-]+$/, '').trim() || fullName;
};

const truncateMeta = (value: string, maxLength: number) => {
  const clean = cleanText(value);
  if (clean.length <= maxLength) return clean;
  const clipped = clean.slice(0, maxLength - 3).trimEnd();
  const lastSpace = clipped.lastIndexOf(' ');
  return `${(lastSpace > 40 ? clipped.slice(0, lastSpace) : clipped).trimEnd()}...`;
};

const safeJsonLd = (value: unknown) =>
  JSON.stringify(value).replace(/</g, '\\u003c');

const makeHighlights = (product: Product) => {
  const highlights = new Set<string>();
  if (product.category) highlights.add(`Category: ${product.category}`);
  if (product.subcategory) highlights.add(`Collection: ${product.subcategory}`);
  const availableQuantity = getAvailableQuantity(product);
  if (availableQuantity !== null) highlights.add(`Available stock: ${availableQuantity}`);
  if (Array.isArray(product.sizes) && product.sizes.length) highlights.add(`Available sizes: ${product.sizes.slice(0, 4).join(', ')}`);
  if (Array.isArray(product.attributes)) {
    product.attributes.slice(0, 3).forEach((attr) => {
      const terms = Array.isArray(attr.terms) ? attr.terms.filter(Boolean).slice(0, 3) : [];
      if (attr.name && terms.length) highlights.add(`${attr.name}: ${terms.join(', ')}`);
    });
  }
  if (product.sku) highlights.add(`SKU: ${product.sku}`);
  return Array.from(highlights).slice(0, 6);
};

const ProductDetailPage = () => {
  const { slug } = useParams();
  const { getProductBySlug, products, loading, lastFetchedAt, error, loadFromApi } = useProductStore();
  const settings = useSettingsStore((s) => s.settings);
  const product = getProductBySlug(slug || '');
  const catalogProducts = useMemo(() => {
    const candidates = [...products, ...(getInitialData()?.products || [])];
    const seen = new Set<string>();
    return candidates.filter((candidate) => {
      const key = String(candidate.id || candidate.slug || '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [products]);
  const [quantity, setQuantity] = useState(1);
  const baseGalleryImages = product?.images && product.images.length
    ? product.images
    : (product?.image ? [product.image] : []);
  const [activeImage, setActiveImage] = useState(baseGalleryImages[0] || product?.image || '');
  const [zoomOpen, setZoomOpen] = useState(false);
  const thumbsColRef = useRef<HTMLDivElement | null>(null);
  const thumbsRowRef = useRef<HTMLDivElement | null>(null);
  const viewedProductIdRef = useRef('');
  const addToCart = useCartStore(s => s.addItem);
  const openCartDrawer = useCartStore(s => s.openDrawer);
  const { toggleItem, isInWishlist } = useWishlistStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!slug || product || loading) return;
    loadFromApi({ force: products.length === 0 }).catch(() => undefined);
  }, [loadFromApi, loading, product, products.length, slug]);

  useEffect(() => {
    if (!product) return;
    const trackView = () => {
      if (viewedProductIdRef.current === product.id) return;
      const eventId = trackMetaPixelEvent('ViewContent', productToMetaPixelParams(product), {
        ecommerceItems: [productToGoogleCommerceItem(product)],
        ecommerceValue: Number(product.price) || 0,
      });
      if (eventId) viewedProductIdRef.current = product.id;
    };
    trackView();
    window.addEventListener('brajmart:consent-updated', trackView);
    return () => window.removeEventListener('brajmart:consent-updated', trackView);
  }, [product]);

  const pieceOptions = useMemo(() => {
    if (!product) return [];
    const tiers = Array.isArray(product.piecePricing) ? product.piecePricing : [];
    const normalized = tiers
      .map((t) => ({ pieces: Number(t?.pieces), price: Number(t?.price) }))
      .filter((t) => Number.isFinite(t.pieces) && t.pieces >= 2 && Number.isFinite(t.price) && t.price > 0)
      .sort((a, b) => a.pieces - b.pieces);
    const base = [{ pieces: 1, price: product.price }];
    // de-dupe by pieces, prefer explicit tier (2+)
    const seen = new Set<number>([1]);
    const rest = normalized.filter((t) => (seen.has(t.pieces) ? false : (seen.add(t.pieces), true)));
    return [...base, ...rest];
  }, [product?.id, product?.price, product?.piecePricing]);

  const sizeOptions = useMemo(() => {
    if (!product) return [];
    const sizes = Array.isArray(product.sizes) ? product.sizes : [];
    const cleaned = sizes.map((s) => String(s).trim()).filter(Boolean);

    const parseUnitSize = (raw: string) => {
      const s = raw.toLowerCase().trim().replace(/\s+/g, ' ');
      const match = s.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)$/i) || s.match(/^(\d+(?:\.\d+)?)\s+([a-z]+)$/i);
      if (!match) return null;
      const n = Number(match[1]);
      if (!Number.isFinite(n) || n <= 0) return null;
      const unit = String(match[2] || '').toLowerCase();

      // liquids
      if (unit === 'ml') return { group: 1, value: n };
      if (unit === 'l' || unit === 'lt' || unit === 'ltr' || unit === 'lit' || unit === 'litre' || unit === 'liter' || unit === 'liters' || unit === 'litres') {
        return { group: 1, value: n * 1000 };
      }

      // solids
      if (unit === 'g' || unit === 'gm' || unit === 'grm' || unit === 'gram' || unit === 'grams') return { group: 2, value: n };
      if (unit === 'kg' || unit === 'kgs' || unit === 'kilogram' || unit === 'kilograms') return { group: 2, value: n * 1000 };

      return null;
    };

    const allNumeric = cleaned.length > 0 && cleaned.every((s) => /^\d+$/.test(s));
    if (allNumeric) return [...cleaned].sort((a, b) => Number(a) - Number(b));

    const parsed = cleaned.map((s) => ({ s, k: parseUnitSize(s) }));
    const allParsed = parsed.length > 0 && parsed.every((x) => x.k);
    if (allParsed) {
      return parsed
        .sort((a, b) => (a.k!.group - b.k!.group) || (a.k!.value - b.k!.value) || a.s.localeCompare(b.s))
        .map((x) => x.s);
    }

    return cleaned;
  }, [product?.id, product?.sizes]);

  const sizePricingMap = useMemo(() => {
    if (!product) return new Map<string, number>();
    const entries = Array.isArray(product.sizePricing) ? product.sizePricing : [];
    const map = new Map<string, number>();
    for (const e of entries) {
      const key = String(e?.size ?? '').trim();
      const price = Number(e?.price);
      if (!key) continue;
      if (!Number.isFinite(price) || price <= 0) continue;
      map.set(key, price);
    }
    return map;
  }, [product?.id, product?.sizePricing]);

  const [selectedPieces, setSelectedPieces] = useState<number>(1);
  const [selectedSize, setSelectedSize] = useState<string>(sizeOptions[0] || '');
  const customAttributes = useMemo(() => {
    const raw = Array.isArray(product?.attributes) ? product.attributes : [];
    return raw
      .map((attr) => {
        const record = (attr && typeof attr === 'object') ? (attr as Record<string, unknown>) : {};
        const termsRaw = record.terms;
        const terms = Array.isArray(termsRaw) ? termsRaw.map((t) => String(t).trim()).filter(Boolean) : [];
        return {
          name: String(record.name || ''),
          slug: String(record.slug || '').trim(),
          terms,
        };
      })
      .filter((a) => a.slug && a.terms.length > 0);
  }, [product?.id, product?.attributes]);
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string>>(() =>
    Object.fromEntries(customAttributes.map((attr) => [attr.slug, attr.terms[0] || ''])),
  );

  const colorVariantImages = useMemo(() => {
    if (!product) return [];
    const variants = Array.isArray(product.colorVariants) ? product.colorVariants : [];
    if (!variants.length) return [];

    const colorAttr = customAttributes.find((a) => a.slug.toLowerCase().includes('color') || a.name.toLowerCase().includes('color'));
    const colorSlug = colorAttr?.slug || '';
    if (!colorSlug) return [];

    const selected = String(selectedAttributes[colorSlug] || '').trim();
    if (!selected) return [];

    const match = variants.find((v) => String(v.color || '').toLowerCase() === selected.toLowerCase());
    const images = Array.isArray(match?.images) ? match.images : [];
    return images.map((x) => String(x).trim()).filter(Boolean);
  }, [customAttributes, product, selectedAttributes]);

  const dedupeImages = (list: string[]) => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const raw of list) {
      const url = String(raw || '').trim();
      if (!url) continue;
      const key = url.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(url);
    }
    return out;
  };

  // Thumbnails should show all images. If a color is selected, show its images first,
  // but still include the base gallery afterwards (like your "pic 2" layout).
  const thumbImages = useMemo(() => {
    const base = Array.isArray(baseGalleryImages) ? baseGalleryImages : [];
    const color = Array.isArray(colorVariantImages) ? colorVariantImages : [];
    return dedupeImages(color.length ? [...color, ...base] : base);
  }, [baseGalleryImages.join('|'), colorVariantImages.join('|'), product?.id]);

  const displayImages = thumbImages;
  const variantPricingList = useMemo(() => {
    const raw = Array.isArray(product?.variantPricing) ? product.variantPricing : [];
    return raw
      .map((v) => {
        const record = (v && typeof v === 'object') ? (v as Record<string, unknown>) : {};
        const selectionsRaw = record.selections;
        const selectionsObj =
          selectionsRaw && typeof selectionsRaw === 'object' && !Array.isArray(selectionsRaw)
            ? (selectionsRaw as Record<string, unknown>)
            : {};
        const selections: Record<string, string> = {};
        for (const [k, val] of Object.entries(selectionsObj)) {
          const value = val === null || val === undefined ? '' : String(val);
          if (!value.trim()) continue;
          selections[String(k)] = value;
        }
        const price = Number(record.price);
        return { selections, price };
      })
      .filter((v) => v.selections && typeof v.selections === 'object' && Object.keys(v.selections).length > 0 && Number.isFinite(v.price) && v.price > 0)
      // Prefer the most specific match (e.g., color+size over color-only).
      .sort((a, b) => Object.keys(b.selections).length - Object.keys(a.selections).length);
  }, [product?.id, product?.variantPricing]);

  useEffect(() => {
    setSelectedPieces(1);
    setSelectedSize(sizeOptions[0] || '');
    const next: Record<string, string> = {};
    for (const attr of customAttributes) {
      next[attr.slug] = attr.terms[0] || '';
    }
    setSelectedAttributes(next);
  }, [product?.id, sizeOptions.join('|'), customAttributes.map((a) => `${a.slug}:${a.terms.join('|')}`).join('||')]);

  useEffect(() => {
    // Keep current image if it still exists; otherwise switch to the first thumbnail (color-first).
    if (!displayImages.length) return;
    const current = String(activeImage || '').trim();
    const stillExists = current && displayImages.some((u) => u === current);
    if (!stillExists) setActiveImage(displayImages[0]);
  }, [product?.id, displayImages[0]]);

  const computedPrice = useMemo(() => {
    if (!product) return 0;

    const selection: Record<string, string> = { ...(selectedAttributes || {}) };
    const colorAttr = customAttributes.find((a) => a.slug.toLowerCase().includes('color') || a.name.toLowerCase().includes('color'));
    if (colorAttr?.slug) delete selection[colorAttr.slug]; // color never affects price
    if (selectedSize) selection.size = selectedSize;
    if (selectedPieces && selectedPieces > 1) selection.pieces = String(selectedPieces);

    const matched = variantPricingList.find((v) => {
      const s = v.selections as Record<string, string>;
      return Object.keys(s).every((k) => String(selection[k] ?? '') === String(s[k] ?? ''));
    });
    if (matched) return matched.price;

    if (selectedPieces <= 1) {
      const sized = selectedSize ? sizePricingMap.get(selectedSize) : undefined;
      if (sized && Number.isFinite(sized)) return sized;
      return product.price;
    }

    const explicit = pieceOptions.find((o) => o.pieces === selectedPieces)?.price;
    if (explicit && Number.isFinite(explicit)) return explicit;
    return product.price * selectedPieces;
  }, [pieceOptions, product, selectedAttributes, selectedPieces, selectedSize, sizePricingMap, variantPricingList]);

  const getPriceForSelection = (override: Partial<Record<string, string>> = {}) => {
    if (!product) return 0;

    const selection: Record<string, string> = { ...(selectedAttributes || {}) };
    const colorAttr = customAttributes.find((a) => a.slug.toLowerCase().includes('color') || a.name.toLowerCase().includes('color'));
    if (colorAttr?.slug) delete selection[colorAttr.slug]; // color never affects price
    if (selectedSize) selection.size = selectedSize;
    if (selectedPieces && selectedPieces > 1) selection.pieces = String(selectedPieces);

    for (const k of Object.keys(override)) {
      const v = override[k];
      if (v === undefined || v === null || String(v) === '') delete selection[k];
      else selection[k] = String(v);
    }

    const matched = variantPricingList.find((v) => {
      const s = v.selections as Record<string, string>;
      return Object.keys(s).every((k) => String(selection[k] ?? '') === String(s[k] ?? ''));
    });
    if (matched) return matched.price;

    const pieces = Number(selection.pieces || 1);
    const size = selection.size || '';

    if (pieces <= 1) {
      const sized = size ? sizePricingMap.get(size) : undefined;
      if (sized && Number.isFinite(sized)) return sized;
      return product.price;
    }

    const explicit = pieceOptions.find((o) => o.pieces === pieces)?.price;
    if (explicit && Number.isFinite(explicit)) return explicit;
    return product.price * pieces;
  };

  const colorHexForTerm = (term: string) => {
    const key = term.toLowerCase().trim().replace(/\s+/g, ' ');
    const map: Record<string, string> = {
      black: '#0b0f19',
      white: '#ffffff',
      red: '#ef4444',
      'dark red': '#991b1b',
      maroon: '#7f1d1d',
      orange: '#f97316',
      yellow: '#facc15',
      'light yellow': '#fde68a',
      green: '#22c55e',
      'light green': '#86efac',
      blue: '#3b82f6',
      'dark blue': '#1d4ed8',
      'light blue': '#7dd3fc',
      'sky blue': '#38bdf8',
      pink: '#ec4899',
      purple: '#a855f7',
      brown: '#92400e',
      grey: '#6b7280',
      gray: '#6b7280',
      'multi color': 'conic-gradient(from 180deg, #ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ef4444)',
    };
    return map[key] || null;
  };

  const discount = useMemo(() => product ? getValidDiscountPercent({ ...product, price: computedPrice }) : 0, [computedPrice, product]);
  const validMrp = useMemo(() => product ? getValidMrp({ ...product, price: computedPrice }) : null, [computedPrice, product]);
  const savings = useMemo(() => product ? getValidSavings({ ...product, price: computedPrice }) : 0, [computedPrice, product]);
  const availableQuantity = product ? getAvailableQuantity(product) : null;
  const purchasable = product ? isProductPurchasable(product) : false;
  const maxOrderQuantity = Math.max(0, Number(settings.maxOrderQuantity || 0));
  const quantityLimit = Math.max(1, availableQuantity !== null ? availableQuantity : (maxOrderQuantity || 99));
  const deliveryMin = Math.max(1, positiveNumber(settings.deliveryEtaMinDays, 3));
  const deliveryMax = Math.max(deliveryMin, positiveNumber(settings.deliveryEtaMaxDays, 7));
  const productHighlights = product ? makeHighlights(product) : [];
  const codEligible = product ? product.codEnabled === true || (product.codEnabled === null && Boolean(product.categoryCodEnabled)) : false;
  const lowStockThreshold = Math.max(1, Number(product?.lowStockThreshold || 3));
  const availabilityText = !purchasable
    ? 'Out of stock'
    : availableQuantity === null
    ? 'In stock'
    : availableQuantity <= lowStockThreshold
    ? `Only ${availableQuantity} left`
    : 'In stock';
  const availabilityDetail = !purchasable
    ? 'This product cannot be added to cart right now.'
    : availableQuantity === null
    ? 'Stock is checked again before checkout.'
    : `${availableQuantity} available for order`;

  useEffect(() => {
    setQuantity((current) => Math.min(Math.max(1, current), quantityLimit));
  }, [quantityLimit]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  const inWishlist = useMemo(() => {
    if (!product) return false;
    return isInWishlist(product.id);
  }, [isInWishlist, product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const routeProducts = getInitialData()?.products || [];
    const availableProducts = [...products, ...routeProducts].filter((item, index, list) =>
      list.findIndex((candidate) => candidate.id === item.id || candidate.slug === item.slug) === index
    );
    const candidates = availableProducts.filter((item) => item.id !== product.id && item.slug !== product.slug);
    const sameCategory = candidates.filter((item) =>
      categoryToSlug(item.category || '') === categoryToSlug(product.category || '')
    );
    const fallback = candidates.filter((item) => !sameCategory.some((related) => related.id === item.id));
    return [...sameCategory, ...fallback].slice(0, 6);
  }, [product, products]);
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);

  useEffect(() => {
    if (!product?.slug) return;
    try {
      const existing = JSON.parse(localStorage.getItem('brajmart-recent-products') || '[]');
      const slugs = Array.isArray(existing) ? existing.map(String) : [];
      setRecentSlugs(slugs.filter((item) => item !== product.slug).slice(0, 8));
      localStorage.setItem('brajmart-recent-products', JSON.stringify([product.slug, ...slugs.filter((item) => item !== product.slug)].slice(0, 12)));
    } catch {
      setRecentSlugs([]);
    }
  }, [product?.slug]);

  const recentlyViewedProducts = useMemo(() => recentSlugs
    .map((recentSlug) => products.find((item) => item.slug === recentSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 6), [products, recentSlugs]);
  const [recommendationSections, setRecommendationSections] = useState<RecommendationSection[]>([]);

  useEffect(() => {
    if (!product?.id) {
      setRecommendationSections([]);
      return;
    }
    let active = true;
    fetchProductRecommendations(product.id, 8)
      .then((data) => {
        if (!active) return;
        setRecommendationSections(Array.isArray(data.sections) ? data.sections : []);
      })
      .catch(() => {
        if (active) setRecommendationSections([]);
      });
    return () => {
      active = false;
    };
  }, [product?.id]);

  const variantSuffix = useMemo(() => {
    const parts: string[] = [];
    if (selectedSize) parts.push(`Size: ${selectedSize}`);
    if (selectedPieces && selectedPieces > 1) parts.push(`${selectedPieces} pcs`);
    for (const attr of customAttributes) {
      const v = selectedAttributes[attr.slug];
      if (v) parts.push(`${attr.name || attr.slug}: ${v}`);
    }
    return parts.length ? ` (${parts.join(', ')})` : '';
  }, [customAttributes, selectedAttributes, selectedPieces, selectedSize]);

  const variantProduct = useMemo(() => {
    if (!product) return null;
    const variantImages = displayImages.length ? displayImages : (product.images && product.images.length ? product.images : (product.image ? [product.image] : []));
    const variantIdParts: string[] = [];
    if (selectedSize) variantIdParts.push(`s=${encodeURIComponent(selectedSize)}`);
    if (selectedPieces && selectedPieces > 1) variantIdParts.push(`p=${selectedPieces}`);
    for (const attr of customAttributes) {
      const v = selectedAttributes[attr.slug];
      if (v) variantIdParts.push(`${encodeURIComponent(attr.slug)}=${encodeURIComponent(v)}`);
    }
    const suffix = variantIdParts.length ? `::${variantIdParts.join('::')}` : '';
    return {
      ...product,
      id: `${product.id}${suffix}`,
      price: computedPrice,
      image: variantImages[0] || product.image,
      images: variantImages,
      selectedSize: selectedSize || undefined,
      selectedPieces: selectedPieces || undefined,
      selectedAttributes,
      name: `${product.name}${variantSuffix}`,
    };
  }, [computedPrice, customAttributes, displayImages, product, selectedAttributes, selectedPieces, selectedSize, variantSuffix]);

  const productDescription = useMemo(() => {
    if (!product) return '';
    const peers = getDuplicateProductPeers(product, catalogProducts, 'description');
    const variantLabel = getDistinctiveProductNameSuffix(product, peers);
    const variantDetail = describeVerifiedVariant(variantLabel);
    const description = String(product.description || '').trim();
    return description && variantDetail ? `${variantDetail}\n\n${description}` : description;
  }, [catalogProducts, product]);

  const productSchema = useMemo(() => {
    if (!product) return null;

    const productUrl = `${SITE_URL}/product/${product.slug || slug || ''}`;
    const images = (displayImages.length ? displayImages : (product.images?.length ? product.images : [product.image]))
      .map(absoluteUrl)
      .filter(Boolean);
    const schemaDescription = cleanText(productDescription);
    const price = toSchemaPrice(computedPrice || product.price);
    const brandAttribute = (Array.isArray(product.attributes) ? product.attributes : []).find((attribute) =>
      /^(?:brand|manufacturer brand)$/i.test(String(attribute.name || '').trim())
      || /^(?:brand|manufacturer-brand)$/i.test(String(attribute.slug || '').trim()),
    );
    const brandName = String(brandAttribute?.terms?.[0] || '').trim();
    const catalogSku = String(product.sku || '').trim();
    const skuPeerCount = catalogSku
      ? catalogProducts.filter((item) => String(item.sku || '').trim().toLowerCase() === catalogSku.toLowerCase()).length
      : 0;
    const skuIsUnique = Boolean(catalogSku)
      && product.skuIsUnique !== false
      && skuPeerCount <= 1;

    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${productUrl}#product`,
      name: cleanText(product.name),
      ...(schemaDescription ? { description: schemaDescription } : {}),
      image: images,
      ...(skuIsUnique ? { sku: catalogSku } : {}),
      ...(brandName ? { brand: { '@type': 'Brand', name: brandName } } : {}),
      category: product.category,
      ...(price ? { offers: {
        '@type': 'Offer',
        url: productUrl,
        price,
        priceCurrency: 'INR',
        availability: purchasable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: {
          '@type': 'Organization',
          '@id': `${SITE_URL}/#organization`,
          name: SITE_NAME,
          url: SITE_URL,
        },
      } } : {}),
      ...(product.hasApprovedReviews === true && product.rating > 0 && product.reviewCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: Number(product.rating).toFixed(1),
              reviewCount: Number(product.reviewCount),
            },
          }
        : {}),
    };
  }, [
    computedPrice,
    catalogProducts,
    displayImages,
    product,
    productDescription,
    purchasable,
    slug,
  ]);

  const productBreadcrumbSchema = useMemo(() => {
    if (!product) return null;
    const categoryPath = `/category/${categoryToSlug(product.category)}`;
    const items = [
      { name: 'Home', path: '/' },
      { name: product.category, path: categoryPath },
    ];
    if (product.subcategory) {
      items.push({ name: product.subcategory, path: `${categoryPath}/${categoryToSlug(product.subcategory)}` });
    }
    items.push({ name: product.name, path: `/product/${product.slug}` });
    return breadcrumbSchema(items);
  }, [product]);

  const productUrl = useMemo(() => {
    if (!product) return '';
    return `${SITE_URL}/product/${product.slug || slug || ''}`;
  }, [product, slug]);

  const primaryImage = useMemo(() => {
    if (!product) return '';
    return absoluteUrl(displayImages[0] || product.image);
  }, [displayImages, product]);

  const metaTitle = useMemo(() => {
    if (!product) return 'BrajMart';
    const title = getProductTitleText(product);
    const alreadyIncludesBrand = /\bbrajmart\b/i.test(title);
    const brandSuffix = !alreadyIncludesBrand && title.length <= 59 ? ' | BrajMart' : '';
    return truncateMeta(`${title}${brandSuffix}`, 120);
  }, [product]);

  const metaDescription = useMemo(() => {
    if (!product) return '';
    const peers = getDuplicateProductPeers(product, catalogProducts, 'metaDescription');
    const descriptionPeers = peers.length ? peers : getDuplicateProductPeers(product, catalogProducts, 'description');
    const variantDetail = describeVerifiedVariant(getDistinctiveProductNameSuffix(product, descriptionPeers));
    const distinctIdentity = descriptionPeers.length && !variantDetail ? `Product listed as ${product.name}.` : '';
    const sourceDescription = cleanText(product.metaDescription || productDescription || product.description);
    const fullDescription = [sourceDescription, variantDetail || distinctIdentity].filter(Boolean).join(' ');
    return truncateMeta(fullDescription || `View ${product.name} in the ${product.category || 'BrajMart'} collection.`, 220);
  }, [catalogProducts, product, productDescription]);

  const handleAddToCart = () => {
    if (!variantProduct) return;
    if (!purchasable) {
      toast.error('This product is out of stock');
      return;
    }
    addToCart(variantProduct, quantity);
    openCartDrawer(variantProduct.id);
    toast.success(`${variantProduct.name} added to cart!`);
  };

  const handleBuyNow = () => {
    if (!variantProduct) return;
    if (!purchasable) {
      toast.error('This product is out of stock');
      return;
    }
    addToCart(variantProduct, quantity);
    navigate('/checkout');
  };

  const handleToggleWishlist = () => {
    if (!product) return;
    toggleItem(product);
    if (!inWishlist) {
      trackMetaPixelEvent('AddToWishlist', productToMetaPixelParams(product));
    }
    toast.success(inWishlist ? 'Removed from wishlist' : 'Added to wishlist');
  };

  if (!product) {
    const hasAttemptedCatalogLoad = lastFetchedAt > 0 || Boolean(error);
    if (loading || !hasAttemptedCatalogLoad) {
      return (
        <div className="min-h-screen bg-background">
          <SEO
            title="Loading Product | Brajmart"
            description="Brajmart is loading this product page."
            path={slug ? `/product/${slug}` : '/products'}
            robots="noindex,follow"
          />
          <AnnouncementBar /><Navbar />
          <div className="container mx-auto px-4 py-20 text-center">
            <div className="inline-flex items-center gap-2 text-muted-foreground">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground" />
              <span>Loading product...</span>
            </div>
          </div>
          <Footer />
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-background">
        <SEO
          title={error ? 'Product temporarily unavailable | Brajmart' : 'Product Not Found | Brajmart'}
          description={error ? 'BrajMart could not load this product right now.' : 'This Brajmart product is no longer available.'}
          path={slug ? `/product/${slug}` : '/products'}
          robots="noindex,follow"
        />
        <AnnouncementBar /><Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          {error ? (
            <>
              <h1 className="font-cinzel text-2xl font-bold mb-4">We couldn’t load this product</h1>
              <CatalogLoadError
                title="Product details are temporarily unavailable"
                message="Please try again. If the problem continues, browse the catalog and come back later."
                onRetry={() => { void loadFromApi({ force: true }).catch(() => undefined); }}
              />
              <Link to="/products" className="mt-4 inline-block text-saffron hover:underline">Browse all products</Link>
            </>
          ) : (
            <>
              <h1 className="font-cinzel text-2xl font-bold mb-4">Product Not Found</h1>
              <Link to="/products" className="text-saffron hover:underline">Browse all products</Link>
            </>
          )}
        </div>
        <Footer />
      </div>
    );
  }

  // Thumbnails scroll naturally (wheel / touch); hover swaps active image.

  const renderInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={`b-${idx}`}>{part.slice(2, -2)}</strong>;
      }
      return <span key={`t-${idx}`}>{part}</span>;
    });
  };

  const renderDescription = (text: string) => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const blocks: JSX.Element[] = [];
    let buffer: string[] = [];
    const flushList = () => {
      if (!buffer.length) return;
      blocks.push(
        <ul key={`list-${blocks.length}`} className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
          {buffer.map((item, idx) => (
            <li key={`li-${idx}`}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      buffer = [];
    };

    lines.forEach((line) => {
      const isBullet = /^[-*•]\s+/.test(line);
      if (isBullet) {
        buffer.push(line.replace(/^[-*•]\s+/, ''));
      } else {
        flushList();
        blocks.push(
          <p key={`p-${blocks.length}`} className="text-sm text-muted-foreground leading-relaxed">
            {renderInline(line)}
          </p>
        );
      }
    });
    flushList();
    return blocks;
  };

  const productDetailsPanel = (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <h2 className="font-playfair text-xl font-bold text-foreground">Product Details</h2>
      {productDescription && productDescription.trim() ? (
        <div className="line-clamp-4 space-y-2">{renderDescription(productDescription)}</div>
      ) : (
        <p className="text-sm text-muted-foreground/70 italic">No detailed description has been added yet.</p>
      )}
      {productHighlights.length > 0 && (
        <div className="pt-2">
          <h3 className="text-sm font-bold text-foreground">Highlights</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {productHighlights.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-tulsi" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="divide-y divide-border border-t border-border">
        {[
          { title: 'Specifications', body: productHighlights.length ? productHighlights.join(' / ') : 'Specifications are based on the selected product and variants.' },
          { title: 'Shipping', body: `Estimated delivery is ${deliveryMin}-${deliveryMax} working days after dispatch.` },
          { title: 'Returns', body: 'Return and replacement eligibility is confirmed during checkout and follows the current BrajMart return policy.' },
          { title: 'Product information', body: 'Review the description, photos, price, stock and available options shown on this product page. Contact support if you need a detail that is not listed.' },
        ].map((item) => (
          <details key={item.title} className="group py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-foreground">
              {item.title}
              <ChevronRight size={16} className="transition group-open:rotate-90" aria-hidden="true" />
            </summary>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
          </details>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-24 md:pb-0">
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="robots" content="index,follow" />
        <link rel="canonical" href={productUrl} />
        <meta property="og:type" content="product" />
        <meta property="og:site_name" content="BrajMart" />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:url" content={productUrl} />
        {primaryImage ? <meta property="og:image" content={primaryImage} /> : null}
        <meta property="product:price:amount" content={toSchemaPrice(computedPrice)} />
        <meta property="product:price:currency" content="INR" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={metaTitle} />
        <meta name="twitter:description" content={metaDescription} />
        {primaryImage ? <meta name="twitter:image" content={primaryImage} /> : null}
        {productSchema ? (
          <script type="application/ld+json">
            {safeJsonLd(productSchema)}
          </script>
        ) : null}
        {productBreadcrumbSchema ? (
          <script type="application/ld+json">{safeJsonLd(productBreadcrumbSchema)}</script>
        ) : null}
      </Helmet>
      <AnnouncementBar /><Navbar />

      <main className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-4 sm:py-6">
        {/* Breadcrumb */}
        <div className="mb-4 flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:mb-6 sm:text-sm">
          <Link to="/" className="hover:text-saffron">Home</Link>
          <ChevronRight size={14} />
          <Link to={`/category/${categoryToSlug(product.category)}`} className="hover:text-saffron">{product.category}</Link>
          {product.subcategory ? (
            <><ChevronRight size={14} /><Link to={`/category/${categoryToSlug(product.category)}/${categoryToSlug(product.subcategory)}`} className="hover:text-saffron">{product.subcategory}</Link></>
          ) : null}
          <ChevronRight size={14} />
          <span className="text-foreground line-clamp-1">{product.name}</span>
        </div>

        <div className="grid min-w-0 gap-6 md:grid-cols-2 md:gap-8 lg:gap-12">
          {/* Image */}
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }} className="min-w-0 space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              {thumbImages.length > 1 && (
                <div className="sm:hidden">
                  <div ref={thumbsRowRef} className="flex gap-2 overflow-x-auto scrollbar-hide py-1">
                    {thumbImages.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onMouseEnter={() => setActiveImage(img)}
                        onFocus={() => setActiveImage(img)}
                        onClick={() => setActiveImage(img)}
                        className={`shrink-0 rounded-xl border ${activeImage === img ? 'border-saffron' : 'border-border'} overflow-hidden bg-pearl w-16 h-16`}
                        aria-label={`View image ${idx + 1}`}
                      >
                        <img
                          src={toSquareImageUrl(img)}
                          alt={`${product.name} ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          width={160}
                          height={160}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {thumbImages.length > 1 && (
                <div className="hidden sm:flex flex-col items-center gap-2 w-20">
                  <div ref={thumbsColRef} className="w-full flex flex-col gap-2 overflow-y-auto scrollbar-hide max-h-[420px] pr-1">
                    {thumbImages.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onMouseEnter={() => setActiveImage(img)}
                        onFocus={() => setActiveImage(img)}
                        onClick={() => setActiveImage(img)}
                        className={`rounded-xl border ${activeImage === img ? 'border-saffron' : 'border-border'} overflow-hidden bg-pearl aspect-square w-full`}
                        aria-label={`View image ${idx + 1}`}
                      >
                        <img
                          src={toSquareImageUrl(img)}
                          alt={`${product.name} ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          width={160}
                          height={160}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="relative rounded-2xl overflow-hidden border border-border bg-pearl aspect-square w-full md:max-w-[520px] md:mx-auto text-left"
              >
              <img
                src={toSquareImageUrl(activeImage || product.image)}
                alt={cleanText(product.name)}
                loading="eager"
                decoding="async"
                {...({ fetchpriority: 'high' } as Record<string, string>)}
                width={640}
                height={640}
                className="w-full h-full object-cover"
              />
              {product.badge && (
                <span className={`absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-bold ${product.badge === 'bestseller' ? 'bg-gold-gradient text-maroon-dark' : 'bg-saffron text-primary-foreground'}`}>
                  {product.badge === 'bestseller' ? 'Featured' : 'New'}
                </span>
              )}
              {discount > 0 && (
                <span className="discount-badge absolute top-4 right-4 px-3 py-1 rounded-full bg-tulsi text-primary-foreground text-xs font-bold">
                  {discount}% OFF
                </span>
              )}
              </button>
            </div>
            {productDetailsPanel}
          </motion.div>

          {/* Details */}
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }} className="min-w-0 space-y-4 sm:space-y-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{product.category}</span>
              <h1 className="mt-1 font-playfair text-[1.55rem] font-bold leading-tight text-foreground md:text-3xl">{cleanText(product.name)}</h1>
              <p className="mt-1 text-xs text-muted-foreground">SKU: {product.sku || product.id}</p>
            </div>

            {/* Rating */}
            <div className="flex flex-wrap items-center gap-2">
              {hasReviewRating(product) ? (
                <span className="inline-flex h-6 items-center gap-1 rounded-sm bg-[#388e3c] px-2 font-sans text-xs font-semibold leading-none text-white">
                  {Number(product.rating).toFixed(1).replace(/\.0$/, '')}
                  <Star size={12} strokeWidth={2.4} className="fill-white text-white" aria-hidden="true" />
                </span>
              ) : null}
              <a href="#reviews" className="font-sans text-sm font-medium text-[#878787] underline-offset-4 hover:text-saffron hover:underline premium-focus">
                {hasReviewRating(product) ? `${Number(product.reviewCount || 0).toLocaleString('en-IN')} reviews` : 'No reviews yet'}
              </a>
            </div>

            {/* Price */}
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-2">
              <span className="product-detail-price-current font-sans text-[26px] font-bold leading-none text-[#212121] md:text-[30px]">{formatPrice(computedPrice)}</span>
              {validMrp && (
                <>
                  <span className="product-detail-price-original font-sans text-[16px] font-medium leading-none text-[#878787] line-through">{formatPrice(validMrp)}</span>
                  <span className="product-detail-price-save font-sans text-[14px] font-semibold leading-none text-[#388e3c]">{discount}% off</span>
                  <span className="rounded-sm bg-[#e6f4ea] px-2 py-1 font-sans text-[13px] font-semibold leading-none text-[#388e3c]">Save {formatPrice(savings)}</span>
                </>
              )}
              {!purchasable && (
                <span className="px-3 py-1 rounded-full bg-destructive text-primary-foreground text-sm font-extrabold tracking-wide">
                  OUT OF STOCK
                </span>
              )}
            </div>

            <div className={`grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4 ${codEligible ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
              <div className="flex items-start gap-3">
                <PackageCheck size={18} className="mt-0.5 text-tulsi" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-foreground">{availabilityText}</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    {availabilityDetail}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Truck size={18} className="mt-0.5 text-saffron" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-foreground">Delivery estimate</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{deliveryMin}-{deliveryMax} working days after dispatch</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Shield size={18} className="mt-0.5 text-maroon" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-foreground">Payment options</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Available methods are shown at checkout</p>
                </div>
              </div>
              {codEligible && (
                <div className="flex items-start gap-3">
                  <CheckCircle2 size={18} className="mt-0.5 text-tulsi" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-foreground">COD available</p>
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">Pay the total amount at delivery</p>
                  </div>
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-sm font-semibold text-foreground">Quantity:</span>
                <div className="qty-selector flex h-11 w-[130px] items-center justify-between rounded-lg border border-border bg-brand-soft">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={!purchasable || quantity <= 1}
                    className={`qty-btn flex h-full w-11 items-center justify-center rounded-l-lg ${purchasable && quantity > 1 ? 'hover:bg-muted transition-colors' : 'cursor-not-allowed opacity-50'}`}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span id="qty-display" className="font-sans text-base font-bold text-brand-deep">{quantity}</span>
                  <button
                    onClick={() => setQuantity(Math.min(quantityLimit, quantity + 1))}
                    disabled={!purchasable || quantity >= quantityLimit}
                    className={`qty-btn flex h-full w-11 items-center justify-center rounded-r-lg ${purchasable && quantity < quantityLimit ? 'hover:bg-muted transition-colors' : 'cursor-not-allowed opacity-50'}`}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                {availableQuantity !== null && (
                  <span className="text-xs text-muted-foreground">Max {availableQuantity} available</span>
                )}
              </div>

              <div className="product-detail-actions grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_44px] gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_52px] sm:gap-3">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  onPointerEnter={preloadCartDrawer}
                  onPointerDown={preloadCartDrawer}
                  onFocus={preloadCartDrawer}
                  disabled={!purchasable}
                  className={`add-to-cart-btn btn-action w-full ${purchasable ? '' : 'bg-muted text-muted-foreground hover:bg-muted'}`}
                >
                  <ShoppingCart size={18} className="shrink-0" aria-hidden="true" />
                  <span>Add to Cart</span>
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!purchasable}
                  className={`buy-now-btn btn-action-secondary w-full ${purchasable ? '' : 'bg-muted text-muted-foreground hover:bg-muted'}`}
                >
                  <Zap size={17} className="shrink-0 fill-current" aria-hidden="true" />
                  <span>Buy Now</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  className={`wishlist-action inline-flex min-h-[42px] items-center justify-center rounded border transition-colors active:scale-[0.97] sm:min-h-[50px] ${inWishlist ? 'border-[#ff9f00] bg-[#fff7e6] text-[#fb641b]' : 'border-[#e0e0e0] bg-white text-[#212121] hover:border-[#ff9f00] hover:text-[#fb641b]'}`}
                  aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                >
                  <Heart size={18} className={inWishlist ? 'fill-current' : ''} />
                </button>
              </div>

              <div className={`grid min-w-0 gap-2 border-t border-border pt-3 ${codEligible ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                {[
                  { icon: Truck, label: 'Delivery', sub: `${deliveryMin}-${deliveryMax} working days after dispatch`, href: '/shipping-delivery' },
                  ...(codEligible ? [{ icon: CheckCircle2, label: 'COD', sub: 'Cash accepted on delivery', href: '' }] : []),
                  { icon: PackageCheck, label: 'Payment', sub: 'Options shown at checkout', href: '/payment-method' },
                  { icon: RotateCcw, label: 'Returns', sub: 'Review return policy', href: '/return-policy' },
                ].map((badge) => (
                    <div key={badge.label} className="min-w-0 rounded-lg bg-brand-soft p-2 text-center">
                    <badge.icon size={18} className="mx-auto mb-1 text-gold" aria-hidden="true" />
                    <span className="block text-xs font-semibold text-foreground">{badge.label}</span>
                    {badge.href ? (
                      <Link to={badge.href} className="mt-0.5 block text-[0.66rem] leading-4 text-muted-foreground underline-offset-4 hover:text-saffron hover:underline premium-focus">
                        {badge.sub}
                      </Link>
                    ) : (
                      <span className="block text-[0.66rem] leading-4 text-muted-foreground">{badge.sub}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Size & Pieces */}
            {(sizeOptions.length > 0 || pieceOptions.length > 1) && (
              <div className="space-y-4">
                {sizeOptions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-end justify-between gap-3">
                      <label className="block text-sm font-semibold">Size</label>
                      {selectedSize && (
                        <span className="text-xs text-muted-foreground">
                          Selected: <span className="font-semibold text-foreground">{selectedSize}</span>
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {sizeOptions.map((s) => {
                        const active = s === selectedSize;
                        const price = getPriceForSelection({ size: s });
                        const delta = price - computedPrice;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSelectedSize(s)}
                            className={[
                              'rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]',
                              active ? 'border-saffron bg-saffron/10 shadow-sm' : 'border-border bg-card hover:border-saffron/60 hover:bg-muted/40',
                            ].join(' ')}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold">{s}</span>
                              {Number.isFinite(delta) && Math.abs(delta) >= 1 && (
                                <span className={`text-[0.65rem] font-semibold px-2 py-0.5 rounded-full ${delta > 0 ? 'bg-saffron/15 text-saffron' : 'bg-tulsi/10 text-tulsi'}`}>
                                  {delta > 0 ? '+' : ''}{formatPrice(delta)}
                                </span>
                              )}
                            </div>
                            <div className="text-[0.7rem] text-muted-foreground mt-0.5">{formatPrice(price)}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {pieceOptions.length > 1 && (
                  <div className="space-y-2">
                    <div className="flex items-end justify-between gap-3">
                      <label className="block text-sm font-semibold">Quantity Pack</label>
                      {selectedPieces > 1 && (
                        <span className="text-xs text-muted-foreground">
                          Selected: <span className="font-semibold text-foreground">{selectedPieces} pcs</span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {pieceOptions.map((o) => {
                        const value = String(o.pieces);
                        const active = String(selectedPieces) === value;
                        const price = getPriceForSelection({ pieces: value });
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setSelectedPieces(o.pieces)}
                            className={[
                              'rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-[0.98]',
                              active ? 'border-saffron bg-saffron text-primary-foreground shadow-sm' : 'border-border bg-card hover:border-saffron/60',
                            ].join(' ')}
                            aria-pressed={active}
                          >
                            {o.pieces} {o.pieces === 1 ? 'pc' : 'pcs'} · {formatPrice(price)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Custom Attributes */}
            {customAttributes.length > 0 && (
              <div className="space-y-4">
                {customAttributes.map((attr) => {
                  const selected = selectedAttributes[attr.slug] || attr.terms[0] || '';
                  const looksLikeColor = attr.slug.toLowerCase().includes('color') || attr.name.toLowerCase().includes('color');

                  return (
                    <div key={attr.slug} className="space-y-2">
                      <div className="flex items-end justify-between gap-3">
                        <label className="block text-sm font-semibold">{attr.name || attr.slug}</label>
                        {selected && (
                          <span className="text-xs text-muted-foreground">
                            Selected: <span className="font-semibold text-foreground">{selected}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {attr.terms.map((t) => {
                          const active = t === selected;
                          const price = getPriceForSelection({ [attr.slug]: t });
                          const delta = price - computedPrice;
                          const hex = looksLikeColor ? colorHexForTerm(t) : null;
                          const isGradient = typeof hex === 'string' && hex.includes('gradient');

                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setSelectedAttributes((prev) => ({ ...prev, [attr.slug]: t }))}
                              className={[
                                'group rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-[0.98]',
                                active ? 'border-saffron bg-saffron/10 text-foreground shadow-sm' : 'border-border bg-card hover:border-saffron/60',
                              ].join(' ')}
                              aria-pressed={active}
                              title={t}
                            >
                              <span className="inline-flex items-center gap-2">
                                {hex && (
                                  <span
                                    className={['h-4 w-4 rounded-full border border-border/70', active ? 'ring-2 ring-saffron/60 ring-offset-2 ring-offset-background' : ''].join(' ')}
                                    style={isGradient ? { backgroundImage: hex } : { backgroundColor: hex }}
                                  />
                                )}
                                <span>{t}</span>
                                {Number.isFinite(delta) && Math.abs(delta) >= 1 && (
                                  <span className={`text-[0.65rem] font-semibold px-2 py-0.5 rounded-full ${delta > 0 ? 'bg-saffron/15 text-saffron' : 'bg-tulsi/10 text-tulsi'}`}>
                                    {delta > 0 ? '+' : ''}{formatPrice(delta)}
                                  </span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </motion.div>
        </div>

        <ProductReviews productId={product.id} />

        {recommendationSections.map((section) => {
          const sectionProducts = section.items.map((item) => item.product).filter(Boolean);
          if (!sectionProducts.length) return null;
          const sectionTitle = section.sourceType === 'CO_PURCHASE'
            ? 'Often Paired With This'
            : section.sourceType === 'CURATED'
            ? 'You May Also Like'
            : section.sourceType === 'SAME_CATEGORY'
            ? 'More From This Category'
            : section.title;
          const sectionSubtitle = section.sourceType === 'CO_PURCHASE' || section.type === 'frequently_bought_together'
            ? 'Products with a real purchase relationship to this item.'
            : 'Relevant products from the current BrajMart catalog.';
          return (
            <div key={section.type} className="mt-12">
              <SectionHeader
                title={sectionTitle}
                subtitle={sectionSubtitle}
              />
              <ProductCarousel products={sectionProducts} />
            </div>
          );
        })}
        {!recommendationSections.length && relatedProducts.length > 0 && (
          <div className="mt-16">
            <SectionHeader title="You May Also Like" subtitle={`More from ${product.category}`} />
            <ProductCarousel products={relatedProducts} />
          </div>
        )}
        {recentlyViewedProducts.length > 0 && (
          <div className="mt-12">
            <SectionHeader tag="YOUR HISTORY" title="Recently Viewed" subtitle="Continue exploring products you viewed earlier" />
            <ProductCarousel products={recentlyViewedProducts} />
          </div>
        )}
      </main>
      {zoomOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`${product.name} image preview`} onClick={() => setZoomOpen(false)}>
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="absolute -top-4 -right-4 bg-white text-black rounded-full w-9 h-9 flex items-center justify-center shadow"
              aria-label="Close zoom"
            >
              ✕
            </button>
            <div className="rounded-2xl overflow-hidden border border-border bg-black">
              <img
                src={activeImage || product.image}
                alt={cleanText(product.name)}
                loading="eager"
                decoding="async"
                {...({ fetchpriority: 'high' } as Record<string, string>)}
                className="w-full h-full object-contain max-h-[80vh]"
              />
            </div>
          </div>
        </div>
      )}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-3 pt-2 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur md:hidden pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto grid max-w-md grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
          <div className="min-w-[70px]">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Total</p>
            <p className="font-sans text-base font-bold text-foreground">{formatPrice(computedPrice * quantity)}</p>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            onPointerEnter={preloadCartDrawer}
            onPointerDown={preloadCartDrawer}
            onFocus={preloadCartDrawer}
            disabled={!purchasable}
            className={`mobile-product-action min-h-11 rounded-lg bg-maroon px-2 text-xs font-bold text-white transition hover:bg-saffron disabled:bg-muted disabled:text-muted-foreground ${purchasable ? '' : 'hover:bg-muted'}`}
          >
            Add to Cart
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={!purchasable}
            className={`mobile-product-action min-h-11 rounded-lg border border-maroon bg-white px-2 text-xs font-bold text-maroon transition hover:border-saffron hover:text-saffron disabled:border-muted disabled:bg-muted disabled:text-muted-foreground ${purchasable ? '' : 'hover:bg-muted'}`}
          >
            Buy Now
          </button>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ProductDetailPage;



