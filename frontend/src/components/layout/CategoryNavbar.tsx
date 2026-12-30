import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronRight, Menu, X } from 'lucide-react';
import { useProductStore, categoryToSlug } from '@/store/productStore';
import { brajDestinations } from '@/data/brajDestinations';
import { toResponsiveImageUrl } from '@/utils/responsiveImage';

const displayCategoryName = (name: string) =>
  (name || '').trim().toLowerCase() === 'best selling' ? 'Most Selling Products' : name;

const isImageIcon = (icon?: string) => {
  const value = String(icon || '').trim();
  return value.startsWith('data:') || value.startsWith('http') || value.startsWith('/uploads');
};

const CategoryIcon = ({ icon, name }: { icon?: string; name: string }) => {
  const value = String(icon || '').trim();
  if (!value) return null;

  return isImageIcon(value) ? (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-200/80 bg-white shadow-sm md:h-7 md:w-7">
      <img
        src={toResponsiveImageUrl(value, { width: 56, height: 56, quality: 72, fit: 'cover' })}
        alt=""
        width={28}
        height={28}
        className="h-5 w-5 rounded-full object-cover md:h-6 md:w-6"
        loading="lazy"
        decoding="async"
      />
    </span>
  ) : (
    <span
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-amber-200/80 bg-brand-soft !text-[13px] leading-none shadow-sm md:h-7 md:w-7 md:!text-[15px]"
      aria-hidden="true"
      title={name}
    >
      {value}
    </span>
  );
};

const CategoryNavbar = () => {
  const categories = useProductStore((s) => s.categories);
  const [allOpen, setAllOpen] = useState(false);
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);
  const [brajYatraOpen, setBrajYatraOpen] = useState(false);
  const [isMobileCompact, setIsMobileCompact] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const closeOpenMenus = () => {
      setAllOpen(false);
      setExpandedCategoryId(null);
      setBrajYatraOpen(false);
    };

    const onDocPointerDown = (event: MouseEvent | TouchEvent) => {
      const root = rootRef.current;
      if (!root || root.contains(event.target as Node)) return;
      closeOpenMenus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      closeOpenMenus();
    };

    const onWindowScroll = () => closeOpenMenus();

    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('touchstart', onDocPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('touchstart', onDocPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onWindowScroll);
    };
  }, []);

  useEffect(() => {
    setAllOpen(false);
    setExpandedCategoryId(null);
    setBrajYatraOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const updateCompactMode = () => {
      setIsMobileCompact(window.innerWidth < 768 && window.scrollY > 96);
    };

    updateCompactMode();
    window.addEventListener('scroll', updateCompactMode, { passive: true });
    window.addEventListener('resize', updateCompactMode);
    return () => {
      window.removeEventListener('scroll', updateCompactMode);
      window.removeEventListener('resize', updateCompactMode);
    };
  }, []);

  const closeMenus = () => {
    setAllOpen(false);
    setExpandedCategoryId(null);
    setBrajYatraOpen(false);
  };

  return (
    <div className="sticky top-16 z-[70] hidden md:block md:top-[68px]" ref={rootRef}>
      <section className={`relative overflow-visible border-b border-border bg-card transition-shadow duration-300 ${isMobileCompact ? 'shadow-md' : 'shadow-sm'}`}>
        <div className="container mx-auto px-3 md:px-4">
          <div className={`scrollbar-hide transition-all duration-300 md:flex md:h-12 md:flex-nowrap md:justify-between md:gap-1 md:overflow-x-auto md:py-0 ${
            isMobileCompact
              ? 'flex items-center gap-1.5 overflow-x-auto py-1.5'
              : 'grid grid-cols-2 items-center gap-2 overflow-visible py-2'
          }`}>
            <button
              type="button"
              onClick={() => {
                setAllOpen((open) => !open);
                setExpandedCategoryId(null);
                setBrajYatraOpen(false);
              }}
              className="hidden shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-card text-[13px] font-bold text-maroon transition-colors hover:text-saffron md:sticky md:left-0 md:z-[75] md:inline-flex md:h-12 md:w-[92px] md:gap-2 md:rounded-none md:border-y-0 md:border-l-0 md:text-[15px] md:shadow-[8px_0_10px_-10px_rgba(0,0,0,0.4)]"
              aria-expanded={allOpen}
              aria-haspopup="menu"
            >
              {allOpen ? <X size={16} /> : <Menu size={17} />}
              All
            </button>

            {categories.map((cat) => (
              <div
                key={cat.id}
                className={`min-w-max snap-start transition-[flex-basis,width] duration-300 md:flex md:flex-none md:shrink-0 md:justify-center ${
                  isMobileCompact ? 'w-auto shrink-0' : ''
                }`}
              >
                <RouterLink
                  to={`/category/${categoryToSlug(cat.name)}`}
                  className={`inline-flex min-w-max items-center gap-1.5 rounded-full border border-amber-100 bg-white text-center text-[12px] font-semibold leading-tight text-foreground shadow-[0_1px_4px_rgba(88,58,36,0.06)] transition-all duration-300 hover:bg-brand-soft hover:text-saffron md:h-11 md:w-auto md:justify-start md:gap-2 md:border-0 md:bg-transparent md:px-3.5 md:text-[15px] md:shadow-none ${
                    isMobileCompact
                      ? 'min-h-11 w-auto justify-center px-2.5'
                      : 'min-h-11 w-full justify-start px-2.5'
                  }`}
                  onClick={closeMenus}
                >
                  <CategoryIcon icon={cat.icon} name={cat.name} />
                  <span className="whitespace-nowrap !text-[12px] !leading-tight md:!text-[15px]">{displayCategoryName(cat.name)}</span>
                </RouterLink>
              </div>
            ))}

            <div className={`min-w-max snap-start transition-[flex-basis,width] duration-300 md:col-auto md:flex md:flex-none md:shrink-0 md:justify-center ${
              isMobileCompact ? 'w-auto shrink-0' : 'col-span-2'
            }`}>
              <button
                type="button"
                className={`inline-flex items-center justify-center rounded-full border border-amber-100 bg-white px-2.5 text-center text-[12px] font-semibold leading-tight text-foreground shadow-[0_1px_4px_rgba(88,58,36,0.06)] transition-all duration-300 hover:bg-brand-soft hover:text-saffron md:h-11 md:w-auto md:border-0 md:bg-transparent md:px-3.5 md:text-[15px] md:shadow-none ${
                  isMobileCompact ? 'min-h-11 w-auto whitespace-nowrap' : 'min-h-11 w-full'
                }`}
                onClick={() => {
                  setBrajYatraOpen((open) => !open);
                  setAllOpen(false);
                  setExpandedCategoryId(null);
                }}
                aria-expanded={brajYatraOpen}
                aria-haspopup="menu"
              >
                Braj Yatra
              </button>
            </div>
          </div>

          {allOpen && (
            <div className="absolute left-0 top-full z-[76] w-[min(345px,calc(100vw-1rem))]">
              <div className="max-h-[76vh] overflow-y-auto border border-border bg-brand-raised shadow-2xl md:ml-4">
                <div className="border-b border-border bg-brand-soft px-4 py-3">
                  <p className="text-sm font-bold text-maroon">All Categories</p>
                </div>

                <div className="divide-y divide-border">
                  {categories.map((cat) => {
                    const subs = Array.isArray(cat.subcategories) ? cat.subcategories : [];
                    const expanded = expandedCategoryId === cat.id;
                    const categoryPath = `/category/${categoryToSlug(cat.name)}`;

                    return (
                      <div key={cat.id}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[15px] font-bold text-foreground transition-colors hover:bg-brand-soft hover:text-saffron"
                          onClick={() => {
                            if (!subs.length) {
                              closeMenus();
                              navigate(categoryPath);
                              return;
                            }
                            setExpandedCategoryId((current) => (current === cat.id ? null : cat.id));
                          }}
                          aria-expanded={subs.length ? expanded : undefined}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <CategoryIcon icon={cat.icon} name={cat.name} />
                            <span className="truncate">{displayCategoryName(cat.name)}</span>
                          </span>
                          {subs.length ? (
                            <ChevronRight size={15} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
                          ) : (
                            <ChevronRight size={14} />
                          )}
                        </button>

                        {expanded && (
                          <div className="grid gap-1 bg-brand-soft/60 px-4 pb-3">
                            <RouterLink
                              to={categoryPath}
                              className="rounded px-2 py-1.5 text-xs font-bold text-maroon transition-colors hover:bg-brand-raised hover:text-saffron"
                              onClick={closeMenus}
                            >
                              View all {displayCategoryName(cat.name)}
                            </RouterLink>
                            {subs.map((sub) => (
                              <RouterLink
                                key={sub.id}
                                to={`${categoryPath}/${categoryToSlug(sub.name)}`}
                                className="rounded px-2 py-1.5 text-xs font-medium text-brand-muted transition-colors hover:bg-brand-raised hover:text-saffron"
                                onClick={closeMenus}
                              >
                                {sub.name}
                              </RouterLink>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {brajYatraOpen && (
            <div className="absolute right-0 top-full z-[76] w-full md:w-[420px]">
              <div className="max-h-[76vh] overflow-y-auto border border-border bg-brand-raised shadow-2xl md:mr-4">
                <div className="border-b border-border bg-brand-soft px-4 py-3">
                  <p className="text-sm font-bold text-maroon">Braj Yatra</p>
                </div>
                <div className="grid grid-cols-2 gap-2 p-3">
                  {brajDestinations.map((destination) => (
                    <RouterLink
                      key={destination.id}
                      to={`/braj-darshan/${destination.slug}`}
                      className="flex items-center gap-2 rounded border border-border bg-card p-2 text-sm font-semibold text-foreground transition-colors hover:border-saffron hover:text-saffron"
                      onClick={closeMenus}
                    >
                      <img
                        src={toResponsiveImageUrl(destination.templeIcon, { width: 72, height: 72, quality: 72, fit: 'cover' })}
                        alt={`${destination.name} temple icon`}
                        width={36}
                        height={36}
                        className="h-9 w-9 shrink-0 rounded-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                      <span>{destination.name}</span>
                    </RouterLink>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default CategoryNavbar;
