import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, startTransition, Suspense, useEffect, useState } from "react";
import type { ComponentType, ReactElement } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { fetchPublicSettings, productEventsUrl } from "./lib/api";
import { FestivalDecorations } from '@/components/festival/FestivalDecor';
import FestivalWelcome from '@/components/festival/FestivalWelcome';
import { useSettingsStore } from "./store/settingsStore";
import { useProductStore } from "./store/productStore";
import { useCartStore } from "./store/cartStore";
import { useAuthStore } from "./store/authStore";
import { useWishlistStore } from "./store/wishlistStore";
import { DEFAULT_IMAGE, SITE_NAME } from "./lib/seo";
import WhatsAppButton from "./components/layout/WhatsAppButton";
import RouteSEO from "./components/seo/RouteSEO";
import MobileBottomNav from "./components/layout/MobileBottomNav";
import { loadCartDrawer } from "./components/cart/lazyCartDrawer";
import CookieConsentBanner from "./components/layout/CookieConsentBanner";
import { SavedProductsReminderProvider } from "./components/cart/SavedProductsReminder";
import { hasCookieConsent } from "./lib/cookieConsent";

const getQueryDefaults = () => ({
  queries: {
    retry: 1,
    refetchOnWindowFocus: false,
    staleTime: hasCookieConsent() ? 5 * 60 * 1000 : 30 * 1000,
    gcTime: hasCookieConsent() ? 30 * 60 * 1000 : 5 * 60 * 1000,
  },
});

const queryClient = new QueryClient({
  defaultOptions: getQueryDefaults(),
});
const DEFAULT_FAVICON_URL = "/favicon.ico";
const runWhenIdle = (callback: () => void, timeout = 1200) => {
  if (typeof window === 'undefined') {
    callback();
    return () => undefined;
  }
  const requestIdle = window.requestIdleCallback;
  if (requestIdle) {
    const id = requestIdle(callback, { timeout });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(callback, timeout);
  return () => window.clearTimeout(id);
};
const runAfterStartup = (callback: () => void, delay = 9000) => {
  if (typeof window === 'undefined') {
    callback();
    return () => undefined;
  }

  let cleanupIdle = () => undefined;
  const timeoutId = window.setTimeout(() => {
    cleanupIdle = runWhenIdle(callback, 3000);
  }, delay);

  return () => {
    window.clearTimeout(timeoutId);
    cleanupIdle();
  };
};
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const OAuthCallbackPage = lazy(() => import("./pages/OAuthCallbackPage"));
const VerifyOtpPage = lazy(() => import("./pages/VerifyOtpPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const EmailUnsubscribePage = lazy(() => import("./pages/EmailUnsubscribePage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const WishlistPage = lazy(() => import("./pages/WishlistPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const CartDrawer = lazy(loadCartDrawer);
type RouteModule<P extends object = Record<string, never>> = { default: ComponentType<P> };
type PreloadableRoute<P extends object = Record<string, never>> = ComponentType<P> & {
  preload: () => Promise<RouteModule<P>>;
};

const preloadableRoute = <P extends object = Record<string, never>>(
  load: () => Promise<RouteModule<P>>
): PreloadableRoute<P> => {
  let loaded: RouteModule<P> | null = null;
  let pending: Promise<RouteModule<P>> | null = null;

  const preload = () => {
    if (loaded) return Promise.resolve(loaded);
    pending ||= load().then((module) => {
      loaded = module;
      return module;
    }).catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  };

  const RouteComponent = ((props: P) => {
    const [module, setModule] = useState<RouteModule<P> | null>(loaded);
    const [loadError, setLoadError] = useState<Error | null>(null);

    useEffect(() => {
      if (module) return undefined;
      let active = true;
      preload().then((nextModule) => {
        if (active) setModule(nextModule);
      }).catch((error) => {
        if (active) setLoadError(error instanceof Error ? error : new Error(String(error)));
      });
      return () => {
        active = false;
      };
    }, [module]);

    if (loadError) throw loadError;

    if (module) {
      const LoadedComponent = module.default;
      return <LoadedComponent {...props} />;
    }

    if (loaded) {
      const LoadedComponent = loaded.default;
      return <LoadedComponent {...props} />;
    }

    return routeFallback;
  }) as PreloadableRoute<P>;

  RouteComponent.preload = preload;
  return RouteComponent;
};

const Home = preloadableRoute(() => import("./pages/Home"));
const ProductsPage = preloadableRoute(() => import("./pages/ProductsPage"));
const CategoriesPage = preloadableRoute(() => import("./pages/CategoriesPage"));
const CategoryPage = preloadableRoute(() => import("./pages/CategoryPage"));
const ProductDetailPage = preloadableRoute(() => import("./pages/ProductDetailPage"));
const AboutPage = preloadableRoute(() => import("./pages/AboutPage"));
const BlogPage = preloadableRoute(() => import("./pages/BlogPage"));
const BlogPostPage = preloadableRoute(() => import("./pages/BlogPostPage"));
const ContactPage = preloadableRoute(() => import("./pages/ContactPage"));
const HelpCenterPage = preloadableRoute(() => import("./pages/HelpCenterPage"));
const CustomerServicePage = preloadableRoute(() => import("./pages/CustomerServicePage"));
const ShippingDeliveryPage = preloadableRoute(() => import("./pages/ShippingDeliveryPage"));
const ReturnPolicyPage = preloadableRoute(() => import("./pages/ReturnPolicyPage"));
const PrivacyPolicyPage = preloadableRoute(() => import("./pages/PrivacyPolicyPage"));
const PaymentMethodPage = preloadableRoute(() => import("./pages/PaymentMethodPage"));
const TermsPage = preloadableRoute(() => import("./pages/TermsPage"));
const BrajDarshanPage = preloadableRoute(() => import("./pages/BrajDarshanPage"));
const NotFound = preloadableRoute(() => import("./pages/NotFound"));
const UserOrderTracking = lazy(() => import("./pages/UserOrderTracking"));
const PaymentStatusPage = lazy(() => import("./pages/PaymentStatusPage"));
const ThankYouPage = lazy(() => import("./pages/ThankYouPage"));
const ProfileOrdersPage = lazy(() => import("./pages/ProfileOrdersPage"));
const ProfileAddressesPage = lazy(() => import("./pages/ProfileAddressesPage"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminCod = lazy(() => import("./pages/admin/AdminCod"));
const AdminInventory = lazy(() => import("./pages/admin/AdminInventory"));
const AdminBundles = lazy(() => import("./pages/admin/AdminBundles"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminCartFavorites = lazy(() => import("./pages/admin/AdminCartFavorites"));
const AdminPendingPayments = lazy(() => import("./pages/admin/AdminPendingPayments"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminGrowthDashboard = lazy(() => import("./pages/admin/AdminGrowthDashboard"));
const AdminShipments = lazy(() => import("./pages/admin/AdminShipments"));
const AdminPayments = lazy(() => import("./pages/admin/AdminPayments"));
const AdminSettings = lazy(() => import("./pages/admin/AdminSettings"));
const AdminHero = lazy(() => import("./pages/admin/AdminHero"));
const AdminBlogs = lazy(() => import("./pages/admin/AdminBlogs"));
const AdminAuditLogs = lazy(() => import("./pages/admin/AdminAuditLogs"));
const AdminReviews = lazy(() => import("./pages/admin/AdminReviews"));

const routeFallback = <div className="min-h-screen bg-background" />;
const suspenseRoute = (element: ReactElement) => (
  <Suspense fallback={routeFallback}>{element}</Suspense>
);

export const preloadRouteForPath = (pathname: string) => {
  const preloaders: Array<Promise<unknown>> = [];

  if (pathname === '/') preloaders.push(Home.preload());
  if (pathname === '/products' || pathname === '/shop' || pathname.startsWith('/collections/')) preloaders.push(ProductsPage.preload());
  if (pathname === '/categories') preloaders.push(CategoriesPage.preload());
  if (pathname.startsWith('/category/')) preloaders.push(CategoryPage.preload());
  if (pathname.startsWith('/product/')) preloaders.push(ProductDetailPage.preload());
  if (pathname === '/about') preloaders.push(AboutPage.preload());
  if (pathname === '/blog') preloaders.push(BlogPage.preload());
  if (pathname.startsWith('/blog/')) preloaders.push(BlogPostPage.preload());
  if (pathname === '/contact') preloaders.push(ContactPage.preload());
  if (pathname === '/help-center') preloaders.push(HelpCenterPage.preload());
  if (pathname === '/customer-service') preloaders.push(CustomerServicePage.preload());
  if (pathname === '/shipping-delivery') preloaders.push(ShippingDeliveryPage.preload());
  if (pathname === '/return-policy') preloaders.push(ReturnPolicyPage.preload());
  if (pathname === '/privacy-policy') preloaders.push(PrivacyPolicyPage.preload());
  if (pathname === '/payment-method') preloaders.push(PaymentMethodPage.preload());
  if (pathname === '/terms') preloaders.push(TermsPage.preload());
  if (pathname.startsWith('/braj-darshan/')) preloaders.push(BrajDarshanPage.preload());

  return Promise.all(preloaders);
};

const LegacyCategoryRedirect = () => {
  const { slug } = useParams();
  return <Navigate to={`/category/${slug || ''}`} replace />;
};

const noIndexPaths = new Set([
  '/account',
  '/cart',
  '/checkout',
  '/compare',
  '/forgot-password',
  '/login',
  '/my-orders',
  '/orders',
  '/profile',
  '/profile/addresses',
  '/profile/orders',
  '/register',
  '/search',
  '/thank-you',
  '/track-order',
  '/track-orders',
  '/verify-email',
  '/verify-otp',
  '/email/unsubscribe',
  '/wishlist',
]);

const NoIndexRoutes = () => {
  const { pathname } = useLocation();
  const shouldNoIndex = noIndexPaths.has(pathname)
    || pathname.startsWith('/admin')
    || pathname.startsWith('/oauth-callback')
    || pathname.startsWith('/payment-status/');

  if (!shouldNoIndex) return null;

  return (
    <Helmet>
      <meta name="robots" content="noindex, nofollow" />
    </Helmet>
  );
};

const StorefrontWhatsAppButton = () => {
  const location = useLocation();
  if (location.pathname.startsWith('/admin')) return null;
  return <WhatsAppButton />;
};

const StorefrontCartDrawer = () => {
  const drawerOpen = useCartStore((s) => s.drawerOpen);
  if (!drawerOpen) return null;

  return (
    <Suspense fallback={null}>
      <CartDrawer />
    </Suspense>
  );
};

const ScrollToTop = () => {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, search]);

  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return;
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  return null;
};

const App = () => {
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const settings = useSettingsStore((s) => s.settings);
  const loadProducts = useProductStore((s) => s.loadFromApi);
  const loadCart = useCartStore((s) => s.loadFromApi);
  const loadWishlist = useWishlistStore((s) => s.loadFromApi);
  const authToken = useAuthStore((s) => s.token);
  const brandImage = settings.storeLogo || DEFAULT_IMAGE;
  const favicon = settings.favicon || DEFAULT_FAVICON_URL;
  const sanitizeBadges = (badges?: string[]) =>
    (badges || []).filter((b) => !/\bCOD\b/i.test(b) && !/cash on delivery/i.test(b));

  useEffect(() => {
    return runWhenIdle(() => {
      startTransition(() => {
        useSettingsStore.persist.rehydrate();
        useAuthStore.persist.rehydrate();
        useCartStore.persist.rehydrate();
        useWishlistStore.persist.rehydrate();
      });
    }, 800);
  }, []);

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      try {
        const data = await fetchPublicSettings({ fresh: true });
        if (!active || !data) return;
        startTransition(() => {
          updateSettings({
            storeName: data.storeName,
            tagline: data.tagline,
            currency: data.currency,
            freeShippingThreshold: data.freeShippingThreshold,
            shippingFee: data.shippingFee,
            storeEmail: data.storeEmail,
            storePhone: data.storePhone,
            storeAddress: data.storeAddress,
            packagingRate: data.packagingRate ?? data.taxRate ?? 0,
            minOrderAmount: data.minOrderAmount,
            maxOrderQuantity: data.maxOrderQuantity,
            deliveryEtaMinDays: data.deliveryEtaMinDays ?? 3,
            deliveryEtaMaxDays: data.deliveryEtaMaxDays ?? 7,
            codFee: data.codFee ?? 40,
            upiEnabled: data.upiEnabled,
            cardEnabled: data.cardEnabled,
            maintenanceMode: data.maintenanceMode,
            metaTitle: data.metaTitle,
            metaDescription: data.metaDescription,
            storeLogo: data.storeLogo,
            favicon: data.favicon,
            socialLinks: data.socialLinks,
            announcementBar: data.announcementBar,
            festivalTheme: data.festivalTheme ?? 'none',
            notifications: data.notifications,
            heroBadges: sanitizeBadges(data.heroBadges),
          });
        });
      } catch {
        // Keep locally persisted defaults
      }
    };
    const isAdminPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    const cleanupStartupSettings = isAdminPath
      ? (loadSettings(), () => undefined)
      : runAfterStartup(loadSettings, 1000);
    const refreshSettings = () => {
      if (document.visibilityState === 'visible') loadSettings();
    };
    const interval = window.setInterval(refreshSettings, 60_000);
    window.addEventListener('focus', refreshSettings);
    return () => {
      active = false;
      cleanupStartupSettings();
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshSettings);
    };
  }, [updateSettings]);

  useEffect(() => {
    const isAdminPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    if (isAdminPath) {
      loadProducts({ force: true });
      return;
    }
    // Prerendered data makes the first paint fast, but it is only a snapshot from
    // build time. Always refresh in the background so newly added products and
    // images appear on every device without requiring another deployment.
    if (window.location.pathname === '/') return runWhenIdle(() => { loadProducts({ force: true }); });
    return runAfterStartup(() => {
      loadProducts({ force: true });
    });
  }, [loadProducts]);

  useEffect(() => {
    const refreshCatalog = () => {
      if (document.visibilityState === 'visible') loadProducts({ force: true });
    };
    const interval = window.setInterval(refreshCatalog, 60_000);
    const updates = typeof EventSource !== 'undefined' ? new EventSource(productEventsUrl) : null;
    updates?.addEventListener('catalog-updated', refreshCatalog);
    window.addEventListener('focus', refreshCatalog);
    document.addEventListener('visibilitychange', refreshCatalog);
    return () => {
      window.clearInterval(interval);
      updates?.close();
      window.removeEventListener('focus', refreshCatalog);
      document.removeEventListener('visibilitychange', refreshCatalog);
    };
  }, [loadProducts]);

  useEffect(() => {
    if (authToken) loadCart();
  }, [authToken, loadCart]);

  useEffect(() => {
    if (!authToken) return;
    useWishlistStore.persist.rehydrate();
    loadWishlist();
  }, [authToken, loadWishlist]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Helmet>
          <meta name="author" content={settings.storeName || SITE_NAME} />
          <meta property="og:image" content={brandImage} />
          <meta name="twitter:image" content={brandImage} />
          <link rel="icon" href={favicon} />
        </Helmet>
        <Toaster />
        <Sonner />
        <CookieConsentBanner onAccept={() => queryClient.setDefaultOptions(getQueryDefaults())} />
        <ScrollToTop />
        <RouteSEO />
        <FestivalDecorations />
        <FestivalWelcome />
        <SavedProductsReminderProvider>
          <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={suspenseRoute(<LoginPage />)} />
          <Route path="/register" element={suspenseRoute(<RegisterPage />)} />
          <Route path="/verify-email" element={suspenseRoute(<VerifyEmailPage />)} />
          <Route path="/verify-otp" element={suspenseRoute(<VerifyOtpPage />)} />
          <Route path="/forgot-password" element={suspenseRoute(<ForgotPasswordPage />)} />
          <Route path="/email/unsubscribe" element={suspenseRoute(<EmailUnsubscribePage />)} />
          <Route path="/oauth-callback" element={suspenseRoute(<OAuthCallbackPage />)} />
          <Route path="/cart" element={suspenseRoute(<CartPage />)} />
          <Route path="/wishlist" element={suspenseRoute(<WishlistPage />)} />
          <Route path="/checkout" element={suspenseRoute(<CheckoutPage />)} />
          <Route path="/profile" element={suspenseRoute(<ProfilePage />)} />
          <Route path="/profile/orders" element={suspenseRoute(<ProfileOrdersPage />)} />
          <Route path="/profile/addresses" element={suspenseRoute(<ProfileAddressesPage />)} />
          <Route path="/orders" element={suspenseRoute(<ProfileOrdersPage />)} />
          <Route path="/track-orders" element={suspenseRoute(<UserOrderTracking />)} />
          <Route path="/search" element={suspenseRoute(<SearchPage />)} />
          <Route path="/category/:slug" element={<CategoryPage />} />
          <Route path="/category/:slug/:subSlug" element={<CategoryPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/shop" element={<ProductsPage />} />
          <Route path="/collections/:collectionPurpose" element={<ProductsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/help-center" element={<HelpCenterPage />} />
          <Route path="/customer-service" element={<CustomerServicePage />} />
          <Route path="/compare" element={suspenseRoute(<ComparePage />)} />
          <Route path="/track-order" element={suspenseRoute(<UserOrderTracking />)} />
          <Route path="/shipping-delivery" element={<ShippingDeliveryPage />} />
          <Route path="/return-policy" element={<ReturnPolicyPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/payment-method" element={<PaymentMethodPage />} />
          <Route path="/payment-status/:token" element={suspenseRoute(<PaymentStatusPage />)} />
          <Route path="/thank-you" element={suspenseRoute(<ThankYouPage />)} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/braj-darshan/:slug" element={<BrajDarshanPage />} />
          <Route path="/product-category/:slug" element={<LegacyCategoryRedirect />} />

          {/* Admin Routes */}
          <Route path="/admin" element={suspenseRoute(<AdminLogin />)} />
          <Route path="/admin/login" element={suspenseRoute(<AdminLogin />)} />
          <Route path="/admin/*" element={suspenseRoute(<AdminLayout />)}>
            <Route path="dashboard" element={suspenseRoute(<AdminDashboard />)} />
            <Route path="orders" element={suspenseRoute(<AdminOrders />)} />
            <Route path="products" element={suspenseRoute(<AdminProducts />)} />
            <Route path="cod" element={suspenseRoute(<AdminCod />)} />
            <Route path="inventory" element={suspenseRoute(<AdminInventory />)} />
            <Route path="bundles" element={suspenseRoute(<AdminBundles />)} />
            <Route path="reviews" element={suspenseRoute(<AdminReviews />)} />
            <Route path="audit-logs" element={suspenseRoute(<AdminAuditLogs />)} />
            <Route path="categories" element={suspenseRoute(<AdminCategories />)} />
            <Route path="blogs" element={suspenseRoute(<AdminBlogs />)} />
            <Route path="users" element={suspenseRoute(<AdminUsers />)} />
            <Route path="cart-favorites" element={suspenseRoute(<AdminCartFavorites />)} />
            <Route path="pending-payments" element={suspenseRoute(<AdminPendingPayments />)} />
            <Route path="analytics" element={suspenseRoute(<AdminAnalytics />)} />
            <Route path="growth" element={suspenseRoute(<AdminGrowthDashboard />)} />
            <Route path="shipments" element={suspenseRoute(<AdminShipments />)} />
            <Route path="payments" element={suspenseRoute(<AdminPayments />)} />
            <Route path="settings" element={suspenseRoute(<AdminSettings />)} />
            <Route path="hero" element={suspenseRoute(<AdminHero />)} />
          </Route>

          <Route path="*" element={<NotFound />} />
          </Routes>
        </SavedProductsReminderProvider>
          <NoIndexRoutes />
          <MobileBottomNav />
          <StorefrontCartDrawer />
          <StorefrontWhatsAppButton />
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
