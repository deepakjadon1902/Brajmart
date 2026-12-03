import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Truck } from 'lucide-react';
import { useProductStore, categorySlugMap, categoryToSlug } from '@/store/productStore';
import ProductCard from '@/components/product/ProductCard';
import ProductGridSkeleton from '@/components/product/ProductGridSkeleton';
import CommerceEmptyState from '@/components/ui/CommerceEmptyState';
import CatalogLoadError from '@/components/ui/CatalogLoadError';
import AnnouncementBar from '@/components/layout/AnnouncementBar';
import Navbar from '@/components/layout/Navbar';
import CategoryNavbar from '@/components/layout/CategoryNavbar';
import Footer from '@/components/layout/Footer';
import SEO from '@/components/seo/SEO';
import { breadcrumbSchema } from '@/lib/seo';
import { categorySeo } from '@/lib/categorySeo';
import { compareProductsByQuality } from '@/utils/productPresentation';
import { useTrackGoogleItemList } from '@/lib/googleCommerce';

const displayCategoryName = (name: string) =>
  (name || '').trim().toLowerCase() === 'best selling' ? 'Most Selling Products' : name;

const CategoryPage = () => {
  const { slug, subSlug } = useParams();
  const { getProductsByCategory, getProductsBySubcategory, products: catalogProducts, categories, loading, lastFetchedAt, error, loadFromApi } = useProductStore();
  const mappedCategoryName = slug ? categorySlugMap[slug] : undefined;
  const catMeta = categories.find(c =>
    categoryToSlug(c.name) === slug ||
    (mappedCategoryName && categoryToSlug(c.name) === categoryToSlug(mappedCategoryName))
  );
  const categoryName = catMeta?.name || mappedCategoryName || (slug ? slug.replace(/-/g, ' ') : '');

  const subMeta = subSlug
    ? (catMeta?.subcategories || []).find((s) => categoryToSlug(s.name) === subSlug)
    : undefined;
  const subcategoryName = subMeta?.name || (subSlug ? subSlug.replace(/-/g, ' ') : '');

  const products = (subSlug
    ? getProductsBySubcategory(categoryName, subcategoryName)
    : getProductsByCategory(categoryName)).sort(compareProductsByQuality);
  useEffect(() => {
    if (products.length > 0 || loading || lastFetchedAt > 0) return;
    loadFromApi({ force: true }).catch(() => undefined);
  }, [lastFetchedAt, loadFromApi, loading, products.length, slug, subSlug]);
  const hasAttemptedCatalogLoad = lastFetchedAt > 0 || Boolean(error);
  const categoryIsMissing = !loading && hasAttemptedCatalogLoad && !catMeta && products.length === 0;
  const subcategoryIsMissing = Boolean(subSlug) && !subMeta && !loading && hasAttemptedCatalogLoad;
  const visibleCategoryName = displayCategoryName(categoryName || 'Devotional Products');
  const productListRef = useTrackGoogleItemList(
    products,
    `category-${categoryToSlug(categoryName || slug || '')}${subSlug ? `-${categoryToSlug(subMeta?.name || subSlug)}` : ''}`,
    visibleCategoryName,
  );
  const seo = categorySeo(visibleCategoryName, subcategoryName);
  const pageName = seo.pageTitle;
  const canonicalCategorySlug = categoryToSlug(categoryName || slug || '');
  const canonicalSubcategorySlug = subSlug
    ? categoryToSlug(subMeta?.name || subcategoryName || subSlug)
    : '';
  const path = canonicalSubcategorySlug
    ? `/category/${canonicalCategorySlug}/${canonicalSubcategorySlug}`
    : `/category/${canonicalCategorySlug}`;
  const editorialGuide = canonicalSubcategorySlug === 'kanthi-mala'
    ? { title: 'How to Choose and Care for a Tulsi Kanthi Mala', path: '/blog/how-to-choose-and-care-for-a-tulsi-kanthi-mala', summary: 'Compare listing details and follow item-specific care guidance.' }
    : canonicalCategorySlug === 'books' && canonicalSubcategorySlug === 'bhagavad-gita'
      ? { title: 'How to Choose a Bhagavad Gita Edition', path: '/blog/how-to-choose-a-bhagavad-gita-edition', summary: 'A checklist for comparing language and edition information.' }
      : !canonicalSubcategorySlug && canonicalCategorySlug === 'incense-pooja-items'
        ? { title: 'Daily Pooja Essentials: A Practical Shopping Checklist', path: '/blog/daily-pooja-essentials-checklist', summary: 'Organize a list around your household needs and compare product details.' }
        : null;
  const breadcrumbItems = [
    { name: 'Home', path: '/' },
    ...(subSlug ? [{ name: displayCategoryName(categoryName), path: `/category/${canonicalCategorySlug}` }] : []),
    { name: pageName, path },
  ];
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: pageName,
    description: seo.metaDescription,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products.slice(0, 24).map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `https://www.brajmart.com/product/${product.slug}`,
        name: String(product.name || '').replace(/\s+/g, ' ').trim(),
      })),
    },
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={seo.metaTitle}
        description={seo.metaDescription}
        path={path}
        robots={categoryIsMissing || subcategoryIsMissing ? 'noindex,follow' : 'index,follow'}
        schema={[
          breadcrumbSchema(breadcrumbItems),
          ...(products.length ? [collectionSchema] : []),
        ]}
      />
      <AnnouncementBar />
      <Navbar />
      <CategoryNavbar />

      <main>
      {/* Header */}
      <div className="bg-pearl border-b border-border">
        <div className="container mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <Link to="/" className="hover:text-saffron">Home</Link>
              <span>/</span>
              {subSlug ? (
                <>
                  <Link to={`/category/${canonicalCategorySlug}`} className="hover:text-saffron">
                    {displayCategoryName(categoryName || 'Category')}
                  </Link>
                  <span>/</span>
                  <span aria-current="page" className="text-foreground">{subcategoryName || 'Subcategory'}</span>
                </>
              ) : (
                <span aria-current="page" className="text-foreground">{displayCategoryName(categoryName || 'Category')}</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {catMeta && (catMeta.icon?.startsWith('data:') || catMeta.icon?.startsWith('http') || catMeta.icon?.startsWith('/uploads')) ? (
                <img
                  src={catMeta.icon}
                  alt={catMeta.name}
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                  className="w-12 h-12 rounded-full object-cover border border-border"
                />
              ) : (
                catMeta && <span className="text-4xl">{catMeta.icon}</span>
              )}
              <div>
                <h1 className="font-cinzel text-2xl md:text-3xl font-bold text-maroon">
                  {seo.heading}
                </h1>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {seo.description}
                </p>
                <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-saffron">
                  {products.length} products available
                </p>
                {catMeta?.codEnabled && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-tulsi/20 bg-tulsi/10 px-3 py-1 text-xs font-semibold text-tulsi">
                    <Truck size={13} aria-hidden="true" />
                    COD available on this category
                  </p>
                )}
              </div>
            </div>
            {editorialGuide && (
              <aside aria-label="Related shopping guide" className="mt-5 max-w-3xl rounded-xl border border-border bg-card/70 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Related guide</p>
                <Link to={editorialGuide.path} className="mt-1 inline-block font-semibold text-saffron underline-offset-4 hover:underline">
                  {editorialGuide.title}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">{editorialGuide.summary}</p>
              </aside>
            )}
            {!subSlug && catMeta?.subcategories?.length ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {catMeta.subcategories.map((sub) => (
                  <Link
                    key={sub.id}
                    to={`/category/${categoryToSlug(catMeta.name)}/${categoryToSlug(sub.name)}`}
                    className="rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-saffron/50 hover:text-saffron"
                  >
                    {sub.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </motion.div>
        </div>
      </div>

      {/* Products grid */}
      <div className="container mx-auto px-4 py-8">
        {loading ? (
          <ProductGridSkeleton count={10} />
        ) : error && catalogProducts.length === 0 ? (
          <CatalogLoadError onRetry={() => { void loadFromApi({ force: true }).catch(() => undefined); }} />
        ) : products.length > 0 ? (
          <div ref={productListRef} className="product-grid grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,218px)] sm:justify-center sm:gap-3 md:grid-cols-[repeat(auto-fill,236px)] md:gap-4 lg:grid-cols-[repeat(auto-fill,250px)] xl:grid-cols-5">
            {products.map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} variant="compact" priority={i < 2} />
            ))}
          </div>
        ) : (
          <CommerceEmptyState
            title="This collection is still being arranged"
            message="Browse nearby devotional products while this category is updated."
            suggestions={['Puja Items', 'Prasadam', 'Bhagavad Gita', 'Accessories']}
          />
        )}
      </div>
      </main>
      <Footer />
    </div>
  );
};

export default CategoryPage;
