import { lazy, Suspense, useMemo } from 'react';
import { Link } from 'react-router-dom';
import AnnouncementBar from '@/components/layout/AnnouncementBar';
import Navbar from '@/components/layout/Navbar';
import CategoryNavbar from '@/components/layout/CategoryNavbar';
import HeroCarousel from '@/components/hero/HeroCarousel';
import DeferredMount from '@/components/ui/DeferredMount';
import { useProductStore, categoryToSlug } from '@/store/productStore';
import SEO from '@/components/seo/SEO';
import { DEFAULT_DESCRIPTION, DEFAULT_IMAGE, DEFAULT_TITLE, SITE_NAME, SITE_URL, breadcrumbSchema, getOrganizationSchema } from '@/lib/seo';
import { useSettingsStore } from '@/store/settingsStore';
import TrustBar from '@/components/sections/TrustBar';
import PurposeDiscovery from '@/components/sections/PurposeDiscovery';
import {
  BrajStory,
  BundledFavorites,
  NewsletterEngagement,
  WhyBrajMart,
} from '@/components/sections/HomeExperience';
import CollectionSection from '@/components/sections/CollectionSection';
import ExclusiveBooks from '@/components/sections/ExclusiveBooks';
import ExclusiveShop from '@/components/sections/ExclusiveShop';
import BrajYatra from '@/components/sections/BrajYatra';
import Testimonials from '@/components/sections/Testimonials';
import Footer from '@/components/layout/Footer';
import { compareProductsByQuality } from '@/utils/productPresentation';
import { pickHomeProducts } from '@/lib/homeProducts.mjs';
import CatalogLoadError from '@/components/ui/CatalogLoadError';

const ProductTrustFAQ = lazy(() => import('@/components/sections/ProductTrustFAQ'));

const displayCategoryName = (name: string) =>
  (name || '').trim().toLowerCase() === 'best selling' ? 'Most Selling Products' : name;

const Home = () => {
  const products = useProductStore((state) => state.products);
  const categories = useProductStore((state) => state.categories);
  const catalogError = useProductStore((state) => state.error);
  const catalogLoading = useProductStore((state) => state.loading);
  const loadFromApi = useProductStore((state) => state.loadFromApi);
  const storeLogo = useSettingsStore((state) => state.settings.storeLogo);
  const bestSellingProducts = useMemo(() => {
    const items = products.filter((product) => product.tags?.includes('bestseller'));
    return pickHomeProducts(items, compareProductsByQuality, false);
  }, [products]);
  const devotionalAccessories = useMemo(() => {
    const items = products.filter((product) => product.tags?.includes('accessories') || product.category === 'Accessories');
    return pickHomeProducts(items, compareProductsByQuality, false);
  }, [products]);
  const getHomeProductsByCategory = useMemo(() => {
    return (category: string) => pickHomeProducts(products.filter((product) => categoryToSlug(product.category || '') === categoryToSlug(category)), compareProductsByQuality);
  }, [products]);
  // Manual positions override automatic top-six picks within each category.
  const categorySections = useMemo(() => categories || [], [categories]);
  const isBrajmartSpecial = (name: string) => (name || '').trim().toLowerCase() === 'brajmart special';
  const isPrasadam = (name: string) => (name || '').trim().toLowerCase() === 'prasadam';
  const isBooks = (name: string) => ['books', 'spiritual books'].includes((name || '').trim().toLowerCase());
  const brajmartSpecialCategory = categorySections.find((c) => isBrajmartSpecial(c.name));
  const regularCategories = categorySections.filter((c) => !isBrajmartSpecial(c.name) && !isPrasadam(c.name));
  const prasadamCategory = categorySections.find((c) => isPrasadam(c.name));
  const booksIndex = regularCategories.findIndex((c) => isBooks(c.name));
  const orderedCategories = prasadamCategory
    ? [
        ...regularCategories.slice(0, booksIndex >= 0 ? booksIndex : regularCategories.length),
        prasadamCategory,
        ...regularCategories.slice(booksIndex >= 0 ? booksIndex : regularCategories.length),
      ]
    : regularCategories;
  const homeSchema = [
    getOrganizationSchema(storeLogo || DEFAULT_IMAGE),
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    breadcrumbSchema([{ name: 'Home', path: '/' }]),
  ];

  return (
    <div className="min-h-screen bg-background">
      <SEO title={DEFAULT_TITLE} description={DEFAULT_DESCRIPTION} path="/" schema={homeSchema} />
      <AnnouncementBar />
      <Navbar />
      <CategoryNavbar />
      <main id="main-content">
        <HeroCarousel />
        {!catalogLoading && catalogError && products.length === 0 && (
          <div className="storefront-shell px-4">
            <CatalogLoadError
              title="The product catalog is temporarily unavailable"
              message="You can retry now. If it still does not load, please come back later or contact BrajMart support."
              onRetry={() => { void loadFromApi({ force: true }).catch(() => undefined); }}
            />
            <p className="-mt-4 mb-6 text-center text-sm text-muted-foreground"><Link to="/contact" className="font-semibold text-saffron underline underline-offset-2">Contact BrajMart support</Link></p>
          </div>
        )}
          <section className="storefront-shell max-w-6xl py-5 sm:py-7" aria-labelledby="home-catalog-heading">
            <div className="mx-auto max-w-3xl text-center">
              <h2 id="home-catalog-heading" className="font-playfair text-xl font-bold text-foreground sm:text-2xl">
                Shop devotional products for daily bhakti
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">
                BrajMart brings together prasadam, Tulsi malas, spiritual books, puja essentials, deity shringar, clothing and everyday products for devotees and households. Review each listing for its product details, options and availability.
              </p>
            </div>
          </section>
        <TrustBar />
        <PurposeDiscovery categories={categories} />

        {brajmartSpecialCategory && (
          <DeferredMount minHeight={390}>
            <CollectionSection
              tag="BRAJMART COLLECTION"
              title={displayCategoryName(brajmartSpecialCategory.name)}
              subtitle={`Explore ${displayCategoryName(brajmartSpecialCategory.name)} collection`}
              products={getHomeProductsByCategory(brajmartSpecialCategory.name)}
              maxProducts={6}
              viewAllLink={`/category/${categoryToSlug(brajmartSpecialCategory.name)}`}
            />
          </DeferredMount>
        )}

      {bestSellingProducts.length > 0 && (
        <DeferredMount minHeight={390}>
          <CollectionSection
            tag="FEATURED PRODUCTS"
            title="Featured Devotional Products"
            subtitle="A selection from the current BrajMart catalog."
            products={bestSellingProducts}
            maxProducts={6}
            viewAllLink="/products?tag=bestseller"
          />
        </DeferredMount>
      )}

      {prasadamCategory && (
        <DeferredMount minHeight={390}>
          <CollectionSection
            tag="PRASADAM COLLECTION"
            title={displayCategoryName(prasadamCategory.name)}
            subtitle="Blessed offerings selected for devotees and families"
            products={getHomeProductsByCategory(prasadamCategory.name)}
            maxProducts={6}
            bgClass="bg-pearl"
            viewAllLink={`/category/${categoryToSlug(prasadamCategory.name)}`}
          />
        </DeferredMount>
      )}

      {orderedCategories.filter((cat) => !isPrasadam(cat.name)).map((cat, idx) => (
        <DeferredMount key={cat.id} minHeight={390}>
          <CollectionSection
            tag="CATEGORY"
            title={displayCategoryName(cat.name)}
            subtitle={`Explore ${displayCategoryName(cat.name)} collection`}
            products={getHomeProductsByCategory(cat.name)}
            maxProducts={6}
            bgClass={idx % 2 === 0 ? 'bg-pearl' : ''}
            viewAllLink={`/category/${categoryToSlug(cat.name)}`}
          />
        </DeferredMount>
      ))}

      <DeferredMount minHeight={320}>
        <ExclusiveBooks />
      </DeferredMount>

      <DeferredMount minHeight={390}>
        <CollectionSection
          tag="BRAJMART COLLECTION"
          title="Top Devotional Accessories"
          subtitle="Malas, Rudraksha, Bracelets & More"
          products={devotionalAccessories}
          maxProducts={6}
          bgClass="bg-pearl"
          viewAllLink="/products?tag=accessories"
        />
      </DeferredMount>

      <DeferredMount minHeight={220}>
        <WhyBrajMart />
      </DeferredMount>

      <DeferredMount minHeight={360}>
        <Suspense fallback={null}>
          <ProductTrustFAQ />
        </Suspense>
      </DeferredMount>

      <DeferredMount minHeight={220}>
        <ExclusiveShop />
      </DeferredMount>

      <DeferredMount>
        <BundledFavorites />
      </DeferredMount>

      <DeferredMount minHeight={120}>
        <BrajYatra />
      </DeferredMount>

      <DeferredMount rootMargin="420px 0px">
        <Testimonials />
      </DeferredMount>

      <DeferredMount minHeight={120} rootMargin="420px 0px">
        <BrajStory />
      </DeferredMount>

      <DeferredMount minHeight={180}>
        <NewsletterEngagement />
      </DeferredMount>
      </main>

      <DeferredMount>
        <Footer />
      </DeferredMount>
    </div>
  );
};

export default Home;
