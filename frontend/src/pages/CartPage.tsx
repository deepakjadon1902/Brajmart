import { Link } from 'react-router-dom';
import { SavedProductsReminder } from '@/components/cart/SavedProductsReminder';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  CreditCard,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getCartLineKey, useCartStore } from '@/store/cartStore';
import { useSettingsStore } from '@/store/settingsStore';
import { formatPrice } from '@/utils/formatPrice';
import AnnouncementBar from '@/components/layout/AnnouncementBar';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import FreeShippingProgress from '@/components/cart/FreeShippingProgress';
import ProductCarousel from '@/components/product/ProductCarousel';
import { fetchCartRecommendations, validateCart, type CartValidationResponse, type PersistedProductInterestItem, type RecommendationItem } from '@/lib/api';
import { useProductStore } from '@/store/productStore';
import { getValidMrp, getValidSavings, isProductPurchasable } from '@/utils/productPresentation';
import { googleCommerceValue, productToGoogleCommerceItem, publishGoogleCommerceEvent } from '@/lib/googleCommerce';

const DEFAULT_FREE_SHIPPING_THRESHOLD = 299;

const CartPage = () => {
  const { items, removeItem, updateQuantity, clearCart, totalPrice, totalSavings, reconcileValidatedItems } = useCartStore();
  const { settings } = useSettingsStore();
  const products = useProductStore((state) => state.products);
  const [validation, setValidation] = useState<CartValidationResponse | null>(null);
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState('');
  const freeShippingThreshold = Number(settings.freeShippingThreshold) > 0 ? Number(settings.freeShippingThreshold) : DEFAULT_FREE_SHIPPING_THRESHOLD;
  const { shippingFee } = settings;
  const packagingRate = Math.max(0, Number(settings.packagingRate) || 0);
  const subtotal = totalPrice();
  const packagingCost = Math.round(subtotal * packagingRate / 100);
  const shipping = subtotal >= freeShippingThreshold ? 0 : shippingFee;
  const grandTotal = subtotal + packagingCost + shipping;
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const validationById = useMemo(() => new Map((validation?.items || []).map((item) => [getCartLineKey(item), item])), [validation]);
  const unavailableIds = useMemo(() => new Set((validation?.unavailableItems || []).map((item) => String(item.productId))), [validation]);
  const hasUnavailableItems = unavailableIds.size > 0 || items.some((item) => !isProductPurchasable(item.product));
  const hasValidationChanges = Boolean(validation?.changes?.length);
  const canProceedToCheckout = Boolean(validation && !validating && !validationError && !hasUnavailableItems && !hasValidationChanges);
  const serverSubtotal = validation ? Number(validation.subtotal || 0) : subtotal;
  const serverShipping = validation ? Number(validation.shipping || 0) : shipping;
  const serverPackaging = validation ? Number(validation.packaging || 0) : packagingCost;
  const serverTotal = validation ? Number(validation.grandTotal || 0) : grandTotal;
  const serverSavings = validation ? Number(validation.discount || 0) : totalSavings();
  const [serverRecommendations, setServerRecommendations] = useState<RecommendationItem[]>([]);
  const trackedCartView = useRef('');
  const commerceItems = useMemo(() => items.map((item) => productToGoogleCommerceItem(item.product, item.quantity)), [items]);
  const cartCommerceSignature = JSON.stringify(commerceItems);
  const recommendedProducts = useMemo(() => {
    if (serverRecommendations.length) return serverRecommendations.map((item) => item.product).filter(Boolean);
    const cartIds = new Set(items.map((item) => String(item.product.id).split('::')[0]));
    return products
      .filter((product) => !cartIds.has(String(product.id)) && isProductPurchasable(product))
      .slice(0, 4);
  }, [items, products, serverRecommendations]);

  useEffect(() => {
    const productIds = items.map((item) => String(item.product.id).split('::')[0]).filter(Boolean);
    if (!productIds.length) {
      setServerRecommendations([]);
      return;
    }
    let active = true;
    fetchCartRecommendations(productIds, 8)
      .then((data) => {
        if (active) setServerRecommendations(Array.isArray(data.recommendations) ? data.recommendations : []);
      })
      .catch(() => {
        if (active) setServerRecommendations([]);
      });
    return () => {
      active = false;
    };
  }, [items]);

  useEffect(() => {
    if (!items.length) {
      setValidation(null);
      return;
    }
    let cancelled = false;
    setValidating(true);
    setValidationError('');
    const payload: PersistedProductInterestItem[] = items.map((item) => ({
      productId: String(item.product.id).split('::')[0],
      id: String(item.product.id).split('::')[0],
      name: item.product.name,
      image: item.product.image,
      price: item.product.price,
      slug: item.product.slug,
      category: item.product.category,
      quantity: item.quantity,
      selectedSize: item.product.selectedSize,
      selectedPieces: item.product.selectedPieces ? String(item.product.selectedPieces) : undefined,
      selectedAttributes: item.product.selectedAttributes,
      product: item.product as unknown as Record<string, unknown>,
    }));
    validateCart(payload)
      .then((data) => {
        if (!cancelled) setValidation(data);
      })
      .catch((err) => {
        if (!cancelled) setValidationError(err instanceof Error ? err.message : 'Could not validate cart right now.');
      })
      .finally(() => {
        if (!cancelled) setValidating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [items, products, shippingFee, freeShippingThreshold]);

  useEffect(() => {
    if (!items.length || !validation || validating || validationError || hasUnavailableItems || hasValidationChanges) return;
    const trackCartView = () => {
      if (trackedCartView.current === cartCommerceSignature) return;
      if (publishGoogleCommerceEvent('view_cart', { currency: 'INR', value: googleCommerceValue(commerceItems), items: commerceItems })) {
        trackedCartView.current = cartCommerceSignature;
      }
    };
    trackCartView();
    window.addEventListener('brajmart:consent-updated', trackCartView);
    return () => window.removeEventListener('brajmart:consent-updated', trackCartView);
  }, [cartCommerceSignature, commerceItems, hasUnavailableItems, hasValidationChanges, items.length, validation, validationError, validating]);

  const applyCartUpdates = () => {
    if (!validation) return;
    reconcileValidatedItems(validation.items.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity || 1),
      price: Number(item.price || 0),
      originalPrice: item.originalPrice,
      name: item.name,
      slug: item.slug,
      image: item.image,
      category: item.category,
      inStock: item.inStock,
      availableQuantity: item.availableQuantity,
      selectedSize: item.selectedSize,
      selectedPieces: item.selectedPieces,
      selectedAttributes: item.selectedAttributes,
    })));
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <AnnouncementBar />
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-border bg-card shadow-sm">
              <ShoppingBag size={36} className="text-saffron" />
            </div>
            <h1 className="font-cinzel text-2xl font-bold text-foreground mb-2">Your Cart is Empty</h1>
            <p className="text-muted-foreground text-sm mb-6">Add products, review your current total, and continue to checkout.</p>
            <Link to="/" className="inline-block rounded-lg bg-gold-gradient px-6 py-3 text-sm font-bold text-maroon-dark shadow-sm shimmer">
              Continue Shopping
            </Link>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-20 md:pb-0">
      <AnnouncementBar />
      <Navbar />
      <main className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-4 sm:py-8">
        <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link to="/" className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-saffron">
              <ArrowLeft size={16} /> Continue shopping
            </Link>
            <h1 className="font-cinzel text-[1.65rem] font-bold leading-tight text-foreground sm:text-3xl">Shopping Cart</h1>
            <p className="mt-1 text-sm text-muted-foreground">{itemCount} item{itemCount === 1 ? '' : 's'} in your cart, ready to review at checkout.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#D8EAD9] bg-[#F4FBF4] px-3 py-2 text-xs font-semibold text-[#2E7D32]">
              <CreditCard size={14} /> Payment options at checkout
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E7D8C7] bg-brand-raised px-3 py-2 text-xs font-semibold text-foreground">
              <PackageCheck size={14} />
              {validating ? 'Checking current catalog' : validationError ? 'Catalog check unavailable' : validation ? 'Current catalog checked' : 'Catalog check pending'}
            </span>
          </div>
        </div>

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
          <div className="min-w-0 space-y-4">
            {(validationError || validating || (validation?.changes?.length || 0) > 0) && (
              <div className="rounded-lg border border-gold/35 bg-brand-raised p-4">
                <p className="text-sm font-bold text-foreground">
                  {validating ? 'Checking latest price and stock...' : validationError ? 'Cart validation unavailable' : 'Please review cart updates'}
                </p>
                {validationError ? (
                  <p className="mt-1 text-sm text-muted-foreground">{validationError}</p>
                ) : validation?.changes?.length ? (
                  <div className="mt-2 space-y-3">
                    <div className="space-y-1">
                      {validation.changes.map((change, index) => (
                        <p key={`${change.productId}-${change.type}-${index}`} className="text-sm text-muted-foreground">
                          {change.message}
                          {change.previousPrice && change.currentPrice ? ` ${formatPrice(change.previousPrice)} to ${formatPrice(change.currentPrice)}.` : ''}
                        </p>
                      ))}
                    </div>
                    <button type="button" onClick={applyCartUpdates} className="min-h-10 rounded-lg bg-maroon px-4 text-sm font-bold text-white transition hover:bg-saffron">
                      Apply cart updates
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">This usually takes a moment.</p>
                )}
              </div>
            )}
            <section className="min-w-0 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-2 sm:pb-3">
                <div className="min-w-0">
                  <h2 className="font-cinzel text-base font-bold text-foreground sm:text-lg">Cart Items</h2>
                  <p className="hidden text-sm text-muted-foreground sm:block">Review quantity, price, and product details before payment.</p>
                </div>
                <button type="button" onClick={clearCart} className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                  <Trash2 size={13} aria-hidden="true" /> Clear Cart
                </button>
              </div>

              <div className="mt-3 space-y-3 sm:mt-4">
                <AnimatePresence>
                  {items.map(item => (
                    (() => {
                    const baseId = String(item.product.id).split('::')[0];
                    const validated = validationById.get(getCartLineKey(item));
                    const unavailable = unavailableIds.has(baseId) || !isProductPurchasable(item.product);
                    const currentPrice = Number(validated?.price ?? item.product.price);
                    const currentMrp = Number(validated?.originalPrice || 0) > currentPrice ? Number(validated?.originalPrice) : getValidMrp(item.product);
                    const itemSavings = currentMrp ? (currentMrp - currentPrice) * item.quantity : getValidSavings(item.product) * item.quantity;
                    const maxQuantity = validated?.availableQuantity === null || validated?.availableQuantity === undefined ? 99 : Math.max(1, Number(validated.availableQuantity));
                    return (
                    <motion.div
                      key={getCartLineKey(item)}
                      layout
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20, height: 0 }}
                      className="min-w-0 rounded-lg border border-border bg-background/70 p-2 shadow-sm transition-shadow hover:shadow-md sm:p-4"
                    >
                      <div className="grid min-w-0 grid-cols-[64px_minmax(0,1fr)] gap-2.5 sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-4">
                        <Link to={`/product/${item.product.slug}`} className="shrink-0">
                          <span className="block aspect-square w-full overflow-hidden rounded-lg border border-border bg-brand-raised">
                            <img src={item.product.image} alt={item.product.name} className="h-full w-full object-contain p-1.5 transition-transform duration-300 hover:scale-[1.03] sm:p-2" />
                          </span>
                        </Link>
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                            <div className="min-w-0">
                              <Link to={`/product/${item.product.slug}`}>
                                <h3 className="line-clamp-2 font-playfair text-[12.5px] font-semibold leading-snug text-foreground transition-colors hover:text-saffron sm:text-base">{item.product.name}</h3>
                              </Link>
                              <div className="mt-1 flex flex-wrap items-center gap-1 text-[10.5px] sm:mt-2 sm:gap-2 sm:text-xs">
                                <span className="max-w-[8.5rem] truncate rounded-full border border-border bg-card px-1.5 py-0.5 font-medium text-muted-foreground sm:max-w-none sm:px-2.5 sm:py-1">{item.product.category}</span>
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#D8EAD9] bg-[#F4FBF4] px-1.5 py-0.5 font-semibold text-[#2E7D32] sm:px-2.5 sm:py-1">
                                  <BadgeCheck size={12} /> {unavailable ? 'Unavailable' : 'Available'}
                                </span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 sm:mt-3">
                                <span className="font-playfair text-[15px] font-bold text-saffron sm:text-lg">{formatPrice(currentPrice)}</span>
                                {currentMrp && (
                                  <span className="text-xs text-muted-foreground line-through">{formatPrice(currentMrp)}</span>
                                )}
                                {itemSavings > 0 && <span className="text-[11px] font-semibold text-tulsi sm:text-xs">Save {formatPrice(itemSavings)}</span>}
                              </div>
                            </div>
                            <div className="flex items-baseline gap-1.5 text-left sm:block sm:text-right">
                              <p className="text-[10.5px] text-muted-foreground sm:text-xs">Total</p>
                              <span className="font-playfair text-[15px] font-bold text-foreground sm:text-lg">{formatPrice(currentPrice * item.quantity)}</span>
                            </div>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-1.5 sm:mt-4 sm:pt-3">
                            <div className="flex items-center rounded-md border border-border bg-card shadow-sm">
                              <button onClick={() => updateQuantity(item, item.quantity - 1)} disabled={unavailable} className="flex h-7 w-7 items-center justify-center rounded-l-md transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:w-9" aria-label="Decrease quantity">
                                <Minus size={14} />
                              </button>
                              <span className="min-w-8 px-2 text-center text-xs font-bold sm:min-w-10 sm:px-3 sm:text-sm">{item.quantity}</span>
                              <button onClick={() => updateQuantity(item, Math.min(maxQuantity, item.quantity + 1))} disabled={unavailable || item.quantity >= maxQuantity} className="flex h-7 w-7 items-center justify-center rounded-r-md transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:w-9" aria-label="Increase quantity">
                                <Plus size={14} />
                              </button>
                            </div>
                            <button onClick={() => removeItem(item)} className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold text-destructive transition-colors hover:bg-destructive/10 sm:min-h-9 sm:gap-2 sm:px-3 sm:py-2 sm:text-sm">
                              <Trash2 size={15} /> Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                    );
                    })()
                  ))}
                </AnimatePresence>
              </div>
            </section>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-card p-4">
                <ShieldCheck size={18} className="mb-2 text-[#2E7D32]" />
                <p className="text-sm font-bold text-foreground">Protected Payment</p>
                <p className="mt-1 text-xs text-muted-foreground">Online checkout through Cashfree. COD where available.</p>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <Truck size={18} className="mb-2 text-saffron" />
                <p className="text-sm font-bold text-foreground">Delhivery Delivery</p>
                <p className="mt-1 text-xs text-muted-foreground">Pincode check continues at checkout.</p>
              </div>
              <div className="rounded-lg border border-border bg-card p-4">
                <PackageCheck size={18} className="mb-2 text-brand-gold" />
                <p className="text-sm font-bold text-foreground">Careful Packing</p>
                <p className="mt-1 text-xs text-muted-foreground">Packaging fee shown before payment.</p>
              </div>
            </div>

            {recommendedProducts.length > 0 && (
              <section className="min-w-0 overflow-hidden rounded-lg border border-border bg-card p-3 shadow-sm sm:p-5">
                <div className="mb-4">
                  <h2 className="font-cinzel text-lg font-bold text-foreground">
                    {serverRecommendations.some((item) => item.sourceType === 'CO_PURCHASE' || item.type === 'frequently_bought_together') ? 'Often Paired With Your Items' : 'Complete Your Order'}
                  </h2>
                  <p className="text-sm text-muted-foreground">Available products selected from current catalog and order signals.</p>
                </div>
                <ProductCarousel products={recommendedProducts} />
              </section>
            )}
          </div>

          <aside className="min-w-0">
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm lg:sticky lg:top-24">
              <div className="border-b border-border bg-brand-raised px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-cinzel text-lg font-bold text-foreground">Order Summary</h3>
                    <p className="text-xs text-muted-foreground">Transparent total before checkout.</p>
                  </div>
                  <span className="rounded-md border border-border bg-card px-2.5 py-1 text-xs font-bold text-foreground">{itemCount} item{itemCount === 1 ? '' : 's'}</span>
                </div>
              </div>
              <div className="space-y-5 p-5">
                {shippingFee > 0 && <FreeShippingProgress cartTotal={serverSubtotal} threshold={freeShippingThreshold} />}
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-4"><span className="text-muted-foreground">Product subtotal</span><span className="font-semibold">{formatPrice(serverSubtotal)}</span></div>
                  {serverSavings > 0 && (
                    <div className="flex justify-between gap-4 text-tulsi"><span>Savings</span><span className="font-semibold">-{formatPrice(serverSavings)}</span></div>
                  )}
                  <div className="flex justify-between gap-4"><span className="text-muted-foreground">Packaging cost</span><span className="font-semibold">{formatPrice(serverPackaging)}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted-foreground">Shipping charge</span><span className="font-semibold">{serverShipping === 0 ? <span className="text-tulsi">FREE</span> : formatPrice(serverShipping)}</span></div>
                  <div className="flex items-start justify-between gap-4"><span className="text-muted-foreground">COD fee</span><span className="max-w-[52%] text-right font-semibold">Shown after payment choice</span></div>
                  {serverShipping > 0 && <p className="rounded-md bg-brand-raised px-3 py-2 text-xs text-muted-foreground">Free shipping applies on orders of {formatPrice(freeShippingThreshold)} or more.</p>}
                  <div className="border-t border-border pt-4">
                    <div className="flex justify-between gap-4 font-bold text-base">
                      <span>Payable Total</span><span className="font-playfair text-xl text-saffron">{formatPrice(serverTotal)}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Backend validates final price again before payment.</p>
                  </div>
                </div>
                {!canProceedToCheckout ? (
                  <button
                    type="button"
                    disabled
                    className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-muted py-3.5 text-sm font-bold text-muted-foreground"
                  >
                    {validating ? 'Validating cart...' : hasValidationChanges ? 'Apply cart updates first' : hasUnavailableItems ? 'Resolve unavailable items' : 'Cart validation required'}
                  </button>
                ) : (
                  <Link
                    to="/checkout"
                    className="checkout-btn flex w-full items-center justify-center gap-2 rounded-lg bg-gold-gradient py-3.5 text-sm font-bold text-maroon-dark shadow-sm shimmer active:scale-[0.98] transition-transform"
                  >
                    <CreditCard size={17} /> Continue to Checkout
                  </Link>
                )}
                <Link to="/" className="block text-center text-sm font-semibold text-saffron hover:underline">
                  Continue Shopping
                </Link>
              </div>
            </div>
          </aside>
        </div>
        <div className="mt-6">
          <SavedProductsReminder />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CartPage;
