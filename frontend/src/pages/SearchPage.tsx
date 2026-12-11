import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useProductStore } from '@/store/productStore';
import { Search as SearchIcon, ArrowLeft } from 'lucide-react';
import ProductCard from '@/components/product/ProductCard';
import ProductGridSkeleton from '@/components/product/ProductGridSkeleton';
import CommerceEmptyState from '@/components/ui/CommerceEmptyState';
import CatalogLoadError from '@/components/ui/CatalogLoadError';
import AnnouncementBar from '@/components/layout/AnnouncementBar';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { compareProductsByQuality } from '@/utils/productPresentation';
import { rankProductSearch } from '@/lib/productSearch';

const SearchPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const setQuery = (q: string) => setSearchParams(q ? { q } : {}, { replace: true });
  const { products, loading, lastFetchedAt, error, loadFromApi } = useProductStore();
  const hasQuery = query.trim().length >= 2;
  const loadingCatalog = products.length === 0 && (loading || (!lastFetchedAt && !error));
  const results = useMemo(() => rankProductSearch(products, query), [products, query]);
  const resultCount = `${results.length} ${results.length === 1 ? 'result' : 'results'}`;
  const featuredProducts = useMemo(() => [...products].sort(compareProductsByQuality).slice(0, 8), [products]);

  useEffect(() => {
    if (products.length > 0 || loading || lastFetchedAt > 0) return;
    loadFromApi({ force: true }).catch(() => undefined);
  }, [lastFetchedAt, loadFromApi, loading, products.length]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-20 md:pb-0">
      <AnnouncementBar /><Navbar />
      <main className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-4 sm:py-8">
        <div className="mb-5 flex items-center gap-3 sm:mb-6">
          <Link to="/" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Back to home"><ArrowLeft size={20} /></Link>
          <h1 className="font-cinzel text-[1.65rem] font-bold leading-tight sm:text-2xl">Search</h1>
        </div>

        {/* Search input */}
        <form role="search" aria-label="Search products" onSubmit={(event) => event.preventDefault()} className="relative mx-auto mb-6 max-w-2xl sm:mb-8">
          <SearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            maxLength={160}
            placeholder="Search Prasadam, Books, Shringar, Malas..."
            aria-label="Search products"
            enterKeyHint="search"
            className="min-h-12 w-full rounded-xl border border-gold/30 bg-card py-3 pl-11 pr-4 text-sm outline-none transition-colors focus:border-gold sm:rounded-2xl"
          />
        </form>

        {/* Quick search chips */}
        {!hasQuery && (
          <div className="flex flex-wrap gap-2 justify-center mb-8">
            {['Prasadam', 'Bhagavad Gita', 'Tulsi Mala', 'Ghee', 'Incense', 'Dhoti'].map(t => (
            <button key={t} onClick={() => setQuery(t)} className="min-h-11 px-4 py-1.5 rounded-full border border-border bg-card text-sm hover:border-gold hover:text-saffron transition-colors">
                {t}
              </button>
            ))}
          </div>
        )}

        {/* Results */}
        {hasQuery && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <p className="text-sm text-muted-foreground mb-4" aria-live="polite">
              {loadingCatalog ? `Searching for “${query}”…` : error && products.length === 0 ? 'Search results are temporarily unavailable.' : `${resultCount} for “${query}”`}
            </p>
            {loadingCatalog ? (
              <ProductGridSkeleton count={8} />
            ) : error && products.length === 0 ? (
              <CatalogLoadError onRetry={() => { void loadFromApi({ force: true }).catch(() => undefined); }} />
            ) : results.length > 0 ? (
              <div className="product-grid grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,218px)] sm:justify-center sm:gap-3 md:grid-cols-[repeat(auto-fill,236px)] md:gap-4 lg:grid-cols-[repeat(auto-fill,250px)]">
                {results.map((p, i) => <ProductCard key={p.id} product={p} index={i} variant="compact" />)}
              </div>
            ) : (
              <CommerceEmptyState
                title="We couldn't find that yet"
                message="Try a related devotional word, category, or one of the common searches below."
                suggestions={['Puja Items', 'Prasadam', 'Bhagavad Gita', 'Tulsi Mala']}
              />
            )}
          </motion.div>
        )}

        {/* Featured products when no search */}
        {!hasQuery && (
          <div>
            <h2 className="font-cinzel text-lg font-bold text-foreground mb-4 text-center">Featured Products</h2>
            {loadingCatalog ? (
              <ProductGridSkeleton count={8} />
            ) : error && products.length === 0 ? (
              <CatalogLoadError onRetry={() => { void loadFromApi({ force: true }).catch(() => undefined); }} />
            ) : (
              <div className="product-grid grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,218px)] sm:justify-center sm:gap-3 md:grid-cols-[repeat(auto-fill,236px)] md:gap-4 lg:grid-cols-[repeat(auto-fill,250px)]">
                {featuredProducts.map((p, i) => <ProductCard key={p.id} product={p} index={i} variant="compact" />)}
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default SearchPage;
