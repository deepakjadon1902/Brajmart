import * as React from "react";
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Heart, ShoppingCart, Menu, X, User, LogOut, Package, MapPin, BookOpen, ChevronRight } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useWishlistStore } from '@/store/wishlistStore';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toResponsiveImageUrl } from '@/utils/responsiveImage';
import PublicBreadcrumbs from '@/components/seo/PublicBreadcrumbs';
import { useProductStore, categoryToSlug } from '@/store/productStore';
import { trackMetaPixelEvent } from '@/lib/metaPixel';
import { FestivalToran } from '@/components/festival/FestivalDecor';
import { rankProductSearch } from '@/lib/productSearch';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedMobileCategoryId, setExpandedMobileCategoryId] = useState<string | null>(null);
  const scrolledRef = useRef(false);
  const mobileCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const navigate = useNavigate();

  const cartCount = useCartStore(s => s.totalItems());
  const wishlistCount = useWishlistStore(s => s.items.length);
  const { user, isAuthenticated, logout } = useAuthStore();
  const { settings } = useSettingsStore();
  const categories = useProductStore((state) => state.categories);
  const catalog = useProductStore((state) => state.products);
  const quickSearches = ['Prasadam', 'Bhagavad Gita', 'Prabhupad Books', 'Tulsi Mala', 'Japa Mala'];
  const liveSuggestions = React.useMemo(() => rankProductSearch(catalog, searchQuery).slice(0, 5), [catalog, searchQuery]);
  const categorySuggestions = categories
    .filter((category) => category.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    .slice(0, 3);

  useEffect(() => {
    const onScroll = () => {
      const nextScrolled = window.scrollY > 80;
      if (scrolledRef.current === nextScrolled) return;
      scrolledRef.current = nextScrolled;
      setScrolled(nextScrolled);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const openSearch = (query: string) => {
    const term = query.trim();
    if (!term) return;
    trackMetaPixelEvent('Search', { content_type: 'product' });
    setSearchFocused(false);
    navigate(`/search?q=${encodeURIComponent(term)}`);
  };

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    openSearch(searchQuery);
  };

  const handleLogout = () => {
    logout();
    setUserMenuOpen(false);
    navigate('/');
  };

  const closeMobileMenu = () => {
    setMobileOpen(false);
    setExpandedMobileCategoryId(null);
  };

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => mobileCloseButtonRef.current?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobileMenu();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActiveElement?.focus?.();
    };
  }, [mobileOpen]);

  return (
    <>
    <header className={`sticky top-0 z-[80] transition-all duration-300 ${scrolled ? 'glass shadow-md border-b border-gold/20' : 'bg-card border-b border-border'}`}>
      <div className="container mx-auto flex items-center gap-4 h-16 md:h-[68px] px-3 md:px-4">
        <button ref={mobileMenuTriggerRef} className="md:hidden min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-foreground transition hover:bg-muted" onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileOpen} aria-controls="mobile-navigation-drawer">
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <Link to="/" className="flex items-center shrink-0" aria-label={settings.storeName || 'Brajmart home'}>
          {settings.storeLogo ? (
            <img
              src={toResponsiveImageUrl(settings.storeLogo, { width: 220, height: 220, fit: 'contain', quality: 76 })}
              alt={settings.storeName}
              className="h-16 w-24 md:h-24 md:w-32 rounded object-contain"
            />
          ) : (
            <span className="sr-only">{settings.storeName}</span>
          )}
        </Link>

        <form
          onSubmit={handleSearch}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchFocused(false); }}
          className="relative hidden md:flex flex-1 min-w-[360px] max-w-[760px] mx-auto"
        >
          <div className="flex w-full rounded-md border border-gold/40 overflow-hidden bg-card focus-within:border-saffron transition-colors shadow-sm">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              aria-label="Search products"
              placeholder="Search Prasadam, Gita, Tulsi Mala..."
              className="flex-1 px-4 py-3 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
            />
            <button type="submit" className="px-5 bg-saffron text-primary-foreground hover:bg-saffron-light transition-colors" aria-label="Search">
              <Search size={21} />
            </button>
          </div>
          {searchFocused && (
            <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-[120] rounded-lg border border-border bg-card p-4 shadow-xl">
              {searchQuery.trim().length < 2 ? (
                <>
                  <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Quick Searches</p>
                  <div className="flex flex-wrap gap-2">
                    {quickSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => openSearch(term)}
                        className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-gold hover:text-saffron"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="grid gap-3">
                  {liveSuggestions.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Products</p>
                      <div className="grid gap-2">
                        {liveSuggestions.map((product) => (
                          <Link key={product.id} to={`/product/${product.slug}`} onClick={() => setSearchFocused(false)} className="flex items-center gap-3 rounded-md p-2 hover:bg-muted premium-focus">
                            <img
                              src={toResponsiveImageUrl(product.image, { width: 80, height: 80, fit: 'contain', quality: 72 })}
                              alt=""
                              width={40}
                              height={40}
                              className="h-10 w-10 rounded bg-brand-raised object-contain"
                              loading="lazy"
                              decoding="async"
                            />
                            <span className="min-w-0 flex-1 text-sm font-semibold text-foreground line-clamp-1">{product.name}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {categorySuggestions.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Categories</p>
                      <div className="flex flex-wrap gap-2">
                        {categorySuggestions.map((category) => (
                          <Link key={category.id} to={`/category/${categoryToSlug(category.name)}`} onClick={() => setSearchFocused(false)} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-gold premium-focus">
                            <BookOpen size={13} /> {category.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {liveSuggestions.length === 0 && categorySuggestions.length === 0 && (
                    <div className="rounded-md bg-background p-4 text-sm text-muted-foreground">
                      We could not find that yet. Try Prasadam, Tulsi Mala, Bhagavad Gita or Puja Items.
                    </div>
                  )}
                  <button
                    type="submit"
                    className="rounded-md bg-maroon px-4 py-2 text-sm font-bold text-white transition hover:bg-saffron"
                  >
                    See all results
                  </button>
                </div>
              )}
            </div>
          )}
        </form>

        <div className="flex items-center gap-3 sm:gap-5 ml-auto md:ml-0">
          <Link to="/blog" className="hidden lg:flex flex-col items-center gap-0.5 p-1.5 sm:p-2 rounded-full hover:bg-muted transition-colors" aria-label="Blog">
  <svg
    width={20}
    height={20}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="text-foreground"
  >
    <path d="M4 4h11a2 2 0 0 1 2 2v13a1 1 0 0 1-1.5.87L13 18.5l-2.5 1.37A1 1 0 0 1 9 19V6a2 2 0 0 0-2-2H4Z" />
    <path d="M4 4a2 2 0 0 0-2 2v13a1 1 0 0 0 1.5.87L6 18.5" />
    <line x1="11" y1="8" x2="14" y2="8" />
    <line x1="11" y1="11" x2="14" y2="11" />
  </svg>
  <span className="hidden sm:block text-[0.65rem] font-medium text-foreground">Blog</span>
</Link>
          <Link to="/track-orders" className="relative flex flex-col items-center gap-0.5 p-1.5 sm:p-2 rounded-full hover:bg-muted transition-colors" aria-label="Track Orders">
            <MapPin size={20} className="text-foreground" />
            <span className="hidden sm:block text-[0.65rem] font-medium text-foreground">Track Order</span>
          </Link>
          <Link to="/wishlist" className="relative flex flex-col items-center gap-0.5 p-1.5 sm:p-2 rounded-full hover:bg-muted transition-colors" aria-label="Wishlist">
            <Heart size={20} className="text-foreground" />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 right-1 sm:right-2 w-4 h-4 bg-saffron text-primary-foreground text-[0.55rem] font-bold rounded-full flex items-center justify-center">{wishlistCount}</span>
            )}
            <span className="hidden sm:block text-[0.65rem] font-medium text-foreground">Wishlist</span>
          </Link>
          <Link to="/cart" className="relative flex flex-col items-center gap-0.5 p-1.5 sm:p-2 rounded-full hover:bg-muted transition-colors" aria-label="Cart">
            <ShoppingCart size={20} className="text-foreground" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 right-1 sm:right-2 w-4 h-4 bg-saffron text-primary-foreground text-[0.55rem] font-bold rounded-full flex items-center justify-center">{cartCount}</span>
            )}
            <span className="hidden sm:block text-[0.65rem] font-medium text-foreground">Cart</span>
          </Link>

          {isAuthenticated && user ? (
            <div className="relative">
              <button onClick={() => setUserMenuOpen(!userMenuOpen)} className="flex flex-col items-center gap-0.5">
                <span className="w-9 h-9 rounded-full bg-gold-gradient flex items-center justify-center text-maroon-dark font-bold text-sm border-2 border-gold/30">
                  {user.fullName[0]?.toUpperCase()}
                </span>
                <span className="hidden sm:block text-[0.65rem] font-medium text-foreground">Profile</span>
              </button>
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-[90]" onClick={() => setUserMenuOpen(false)} />
                  <div className="absolute right-0 top-14 z-[100] w-48 bg-card rounded-xl border border-border shadow-lg py-2">
                    <div className="px-4 py-2 border-b border-border">
                      <p className="text-sm font-semibold text-foreground">{user.fullName}</p>
                      <p className="text-[0.65rem] text-muted-foreground">{user.email}</p>
                    </div>
                    <Link to="/profile" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors">
                      <User size={14} /> My Profile
                    </Link>
                    <Link to="/orders" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors">
                      <Package size={14} /> My Orders
                    </Link>
                    <Link to="/wishlist" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-muted transition-colors">
                      <Heart size={14} /> Wishlist
                    </Link>
                    <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 text-sm text-destructive hover:bg-muted transition-colors w-full text-left">
                      <LogOut size={14} /> Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-maroon text-maroon text-sm font-medium hover:bg-maroon hover:text-primary-foreground transition-colors">
                <User size={15} /> Login
              </Link>
              <Link to="/register" className="hidden lg:block px-4 py-1.5 rounded-full bg-gold-gradient text-maroon-dark text-sm font-bold shimmer active:scale-[0.97] transition-transform">
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile search */}
      <form role="search" aria-label="Search products" onSubmit={handleSearch} className="md:hidden px-4 pb-3">
        <div className="flex w-full rounded-full border border-gold/30 overflow-hidden bg-card">
          <input type="search" aria-label="Search products" enterKeyHint="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search products..." className="min-h-11 flex-1 px-4 py-2 text-sm bg-transparent outline-none" />
          <button type="submit" className="min-h-11 min-w-11 px-3 bg-saffron text-primary-foreground" aria-label="Search"><Search size={16} /></button>
        </div>
      </form>

      {mobileOpen && (
        <div className="fixed inset-0 z-[130] md:hidden" role="presentation">
          <button type="button" className="absolute inset-0 h-full w-full bg-black/45" onClick={closeMobileMenu} aria-label="Close navigation menu" />
          <aside
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="BrajMart navigation"
            className="absolute left-0 top-0 flex h-full w-[min(340px,85vw)] flex-col overflow-hidden bg-background shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                {settings.storeLogo ? (
                  <img src={toResponsiveImageUrl(settings.storeLogo, { width: 120, height: 120, fit: 'contain', quality: 76 })} alt="" className="h-11 w-14 shrink-0 object-contain" />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate font-playfair text-lg font-bold text-maroon">{settings.storeName || 'BrajMart'}</p>
                  <p className="truncate text-xs text-muted-foreground">{isAuthenticated && user ? 'Welcome, ' + user.fullName : 'Welcome, devotee'}</p>
                </div>
              </div>
              <button ref={mobileCloseButtonRef} type="button" onClick={closeMobileMenu} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition hover:bg-muted" aria-label="Close menu">
                <X size={20} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-3" aria-label="Mobile primary navigation">
              <div className="space-y-1">
                <Link to="/" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-foreground transition hover:bg-brand-soft hover:text-saffron">Home</Link>
                <Link to="/products" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-foreground transition hover:bg-brand-soft hover:text-saffron">Shop All Products</Link>
              </div>

              <div className="mt-4 border-t border-border pt-4">
                <p className="px-3 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Shop by Category</p>
                <div className="space-y-1">
                  {categories.map((category) => {
                    const subcategories = Array.isArray(category.subcategories) ? category.subcategories : [];
                    const expanded = expandedMobileCategoryId === category.id;
                    const categoryPath = `/category/${categoryToSlug(category.name)}`;
                    return (
                      <div key={category.id}>
                        <div className="flex items-center rounded-lg transition hover:bg-brand-soft">
                          <Link to={categoryPath} onClick={closeMobileMenu} className="flex min-h-11 min-w-0 flex-1 items-center px-3 text-sm font-semibold text-foreground hover:text-saffron">
                            <span className="truncate">{category.name}</span>
                          </Link>
                          {subcategories.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setExpandedMobileCategoryId((current) => current === category.id ? null : category.id)}
                              className="flex h-11 w-11 items-center justify-center text-muted-foreground"
                              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${category.name} subcategories`}
                              aria-expanded={expanded}
                            >
                              <ChevronRight size={17} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
                            </button>
                          ) : null}
                        </div>
                        {expanded && (
                          <div className="mb-1 ml-3 border-l border-gold/30 pl-3">
                            <Link to={categoryPath} onClick={closeMobileMenu} className="flex min-h-10 items-center px-2 text-xs font-bold text-maroon hover:text-saffron">View all {category.name}</Link>
                            {subcategories.map((subcategory) => (
                              <Link key={subcategory.id} to={`${categoryPath}/${categoryToSlug(subcategory.name)}`} onClick={closeMobileMenu} className="flex min-h-10 items-center px-2 text-xs text-muted-foreground hover:text-saffron">
                                {subcategory.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <Link to="/braj-darshan/vrindavan" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-foreground transition hover:bg-brand-soft hover:text-saffron">Braj Yatra</Link>
                </div>
              </div>

              <div className="mt-4 border-t border-border pt-4">
                <p className="px-3 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Account & Services</p>
                <div className="space-y-1">
                  <Link to="/track-orders" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-brand-soft hover:text-saffron">Track Order</Link>
                  <Link to="/wishlist" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-brand-soft hover:text-saffron">Wishlist</Link>
                  <Link to="/cart" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-brand-soft hover:text-saffron">Cart</Link>
                  <Link to="/blog" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-brand-soft hover:text-saffron">Blog</Link>
                  {isAuthenticated ? (
                    <>
                      <Link to="/profile" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-brand-soft hover:text-saffron">My Account</Link>
                      <Link to="/orders" onClick={closeMobileMenu} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-foreground hover:bg-brand-soft hover:text-saffron">My Orders</Link>
                      <button onClick={() => { handleLogout(); closeMobileMenu(); }} className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-destructive hover:bg-destructive/10">Logout</button>
                    </>
                  ) : (
                    <div className="flex gap-2 px-3 pt-2">
                      <Link to="/login" onClick={closeMobileMenu} className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-maroon text-sm font-semibold text-maroon">Login</Link>
                      <Link to="/register" onClick={closeMobileMenu} className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-gold-gradient text-sm font-bold text-maroon-dark">Sign Up</Link>
                    </div>
                  )}
                </div>
              </div>
            </nav>
          </aside>
        </div>
      )}
      <FestivalToran />
    </header>
    <PublicBreadcrumbs />
    </>
  );
};

export default Navbar;
