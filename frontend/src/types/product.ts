export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  image: string;
  images?: string[];
  colorVariants?: Array<{ color: string; images: string[] }>;
  categoryId?: number;
  category: string;
  subcategoryId?: number;
  subcategory?: string | null;
  description?: string;
  metaTitle?: string;
  metaDescription?: string;
  rating: number;
  reviewCount: number;
  /** True only when these values come from the public aggregate of approved reviews. */
  hasApprovedReviews?: boolean;
  badge?: 'new' | 'bestseller' | 'combo' | 'exclusive';
  tags?: string[];
  showOnHome?: boolean;
  homePosition?: number | null;
  inStock: boolean;
  /** Canonical backend result; true only when no admin restriction and sellable stock exists. */
  manualOutOfStock?: boolean;
  availabilityStatus?: 'in_stock' | 'out_of_stock' | 'unmanaged' | 'invalid';
  availableQuantity?: number | null;
  inventoryUpdatedAt?: string;
  inventoryUpdatedBy?: string;
  codEnabled?: boolean | null;
  categoryCodEnabled?: boolean;
  stockQuantity?: number | null;
  reservedQuantity?: number;
  lowStockThreshold?: number;
  sku?: string;
  /** Set during catalog build from all published products; false when a SKU is duplicated. */
  skuIsUnique?: boolean;
  hsnCode?: string | null;
  unit?: string | null;
  gstRate?: number | null;
  soldCount?: number;
  sizes?: string[];
  sizePricing?: Array<{ size: string; price: number }>;
  piecePricing?: Array<{ pieces: number; price: number }>;
  attributes?: Array<{ name: string; slug: string; terms: string[] }>;
  variantPricing?: Array<{ selections: Record<string, string>; price: number }>;
  selectedSize?: string;
  selectedPieces?: number;
  selectedAttributes?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
  displayOrder?: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  productCount: number;
  codEnabled?: boolean;
  displayOrder?: number;
  subcategories?: Subcategory[];
}

export interface Collection {
  id: string;
  slug: string;
  name: string;
  description: string;
  purposeKey?: string;
  sortOrder?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}
