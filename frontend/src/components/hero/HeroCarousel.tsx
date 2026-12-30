import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useHeroStore, type HeroSlide } from '@/store/heroStore';
import { toResponsiveImageSrcSet, toResponsiveImageUrl } from '@/utils/responsiveImage';

const mobileHeroWidths = [360, 480, 640, 720, 840];
const desktopHeroWidths = [768, 960, 1280, 1600];
const mobileHeroSizes = '100vw';
const desktopHeroSizes = '100vw';

const HeroCarousel = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [canAutoPlay, setCanAutoPlay] = useState(false);
  const [failedSlideIds, setFailedSlideIds] = useState<Set<string>>(() => new Set());
  const slides = useHeroStore((s) => s.slides);
  const loadSlides = useHeroStore((s) => s.loadFromApi);
  const fallbackSlide = useMemo<HeroSlide>(
    () => ({
      id: 'fallback-hero',
      tag: 'DEVOTIONAL PRODUCTS',
      title: 'Explore Devotional Products from BrajMart',
      subtitle: 'Browse prasadam, spiritual books, puja items, deity shringar, clothing and accessories from the BrajMart catalog.',
      cta: 'Explore Divine Collection',
    }),
    []
  );

  useEffect(() => {
    let refreshInterval: number | undefined;
    let focusListenerAttached = false;
    const runAfterStartup = (callback: () => void, delay: number) => {
      const timeout = window.setTimeout(() => {
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(callback, { timeout: 3000 });
        } else {
          callback();
        }
      }, delay);
      return () => window.clearTimeout(timeout);
    };

    const cleanupInitialLoad = slides.length === 0
      ? runAfterStartup(() => { void loadSlides({ force: true }); }, 2500)
      : undefined;
    const refreshSlides = () => {
      if (document.visibilityState === 'visible') loadSlides({ force: true });
    };
    const cleanupRefresh = runAfterStartup(() => {
      refreshInterval = window.setInterval(refreshSlides, 60_000);
      window.addEventListener('focus', refreshSlides);
      focusListenerAttached = true;
    }, 12_000);
    return () => {
      cleanupInitialLoad?.();
      cleanupRefresh();
      if (refreshInterval) window.clearInterval(refreshInterval);
      if (focusListenerAttached) window.removeEventListener('focus', refreshSlides);
    };
  }, [loadSlides, slides.length]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setCanAutoPlay(true), 4000);
    return () => window.clearTimeout(timeout);
  }, []);

  const displaySlides = useMemo(
    () => slides.filter((slide) => !failedSlideIds.has(slide.id)),
    [failedSlideIds, slides]
  );
  const visibleSlide = useMemo(
    () => displaySlides[selectedIndex] || displaySlides[0] || fallbackSlide,
    [displaySlides, fallbackSlide, selectedIndex]
  );
  const imageOnly = visibleSlide.displayMode === 'image_only';
  const darkText = visibleSlide.textTheme === 'dark';
  const heroOverlayClass = darkText
    ? 'bg-gradient-to-r from-white/78 via-white/30 to-transparent'
    : 'bg-gradient-to-r from-black/70 via-black/28 to-transparent';
  const canNavigateSlides = displaySlides.length > 1;
  const goToPreviousSlide = () => {
    if (!canNavigateSlides) return;
    setSelectedIndex((current) => (current - 1 + displaySlides.length) % displaySlides.length);
  };
  const goToNextSlide = () => {
    if (!canNavigateSlides) return;
    setSelectedIndex((current) => (current + 1) % displaySlides.length);
  };

  useEffect(() => {
    if (!canNavigateSlides || !canAutoPlay) return;
    const interval = window.setInterval(() => {
      setSelectedIndex((current) => (current + 1) % displaySlides.length);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [canAutoPlay, canNavigateSlides, displaySlides.length]);

  useEffect(() => {
    if (selectedIndex >= displaySlides.length) setSelectedIndex(0);
  }, [displaySlides.length, selectedIndex]);

  return (
    <section className="relative bg-background">
      <div className="relative w-full">
        <div className="relative overflow-hidden bg-brand-raised">
          <div className={`relative aspect-[20/7] w-full sm:aspect-[480/133] sm:h-auto sm:min-h-[320px] md:min-h-[320px] xl:min-h-0 ${visibleSlide?.image ? '' : 'hidden sm:block'}`}>
            {visibleSlide?.image ? (
              <Link to="/products" className="absolute inset-0 block" aria-label={visibleSlide.title || 'Explore BrajMart products'}>
                <picture>
                  <source
                    media="(max-width: 639px)"
                    srcSet={toResponsiveImageSrcSet(visibleSlide.image, {
                      widths: mobileHeroWidths,
                      width: 840,
                      height: 294,
                      quality: 70,
                      fit: 'contain',
                    })}
                    sizes={mobileHeroSizes}
                  />
                  <img
                    src={toResponsiveImageUrl(visibleSlide.image, { width: 960, height: 336, quality: 74, fit: 'cover' })}
                    srcSet={toResponsiveImageSrcSet(visibleSlide.image, {
                      widths: desktopHeroWidths,
                      width: 1600,
                      height: 560,
                      quality: 74,
                      fit: 'cover',
                    })}
                    alt={visibleSlide.title}
                    loading="eager"
                    decoding="async"
                    {...({ fetchpriority: 'high' } as Record<string, string>)}
                    width={1600}
                    height={560}
                    sizes={desktopHeroSizes}
                    className="absolute inset-0 h-full w-full object-contain object-center sm:object-cover"
                    onError={() => {
                      if (visibleSlide.id === fallbackSlide.id) return;
                      setFailedSlideIds((current) => {
                        const next = new Set(current);
                        next.add(visibleSlide.id);
                        return next;
                      });
                    }}
                  />
                </picture>
              </Link>
            ) : (
              <div className="absolute inset-0 bg-brand-soft" aria-hidden="true" />
            )}

            {!imageOnly && <div className={`absolute inset-0 hidden sm:block ${heroOverlayClass}`} aria-hidden="true" />}

          </div>

          {!imageOnly && (
          <div className="relative hidden bg-card px-4 py-4 text-center sm:absolute sm:inset-x-0 sm:bottom-0 sm:flex sm:items-end sm:justify-start sm:bg-transparent sm:px-7 sm:pb-9 sm:pt-8 md:px-14 md:pb-10 lg:px-20">
            <div className={`mx-auto max-w-xl text-foreground sm:mx-0 sm:max-w-sm sm:rounded-2xl sm:p-5 ${darkText ? 'sm:bg-white/78 sm:text-maroon' : 'sm:bg-black/58 sm:text-white'} md:max-w-[34rem]`}>
              {visibleSlide.tag && (
                <span className={`block text-[0.58rem] font-bold uppercase tracking-[0.16em] ${darkText ? 'text-maroon' : 'text-saffron sm:text-gold-light'} sm:text-[0.68rem] md:text-xs`}>
                  {visibleSlide.tag}
                </span>
              )}
              <h1 className={`mt-1 font-playfair text-2xl font-bold leading-[1.08] text-maroon sm:mt-2 sm:text-4xl sm:leading-[1.04] ${darkText ? 'sm:text-maroon' : 'sm:text-white'} md:text-5xl`}>
                {visibleSlide.title}
              </h1>
              {visibleSlide.subtitle && (
                <p className={`mx-auto mt-2 max-w-xl text-sm font-medium leading-5 text-muted-foreground sm:mx-0 sm:mt-3 sm:line-clamp-3 sm:leading-6 sm:text-base md:text-lg ${darkText ? 'sm:text-[#29221D]' : 'sm:text-white'}`}>
                  {visibleSlide.subtitle}
                </p>
              )}
              <div className="mt-3 flex flex-wrap justify-center gap-2 sm:mt-4 sm:justify-start sm:gap-3">
                <Link
                  to="/products"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#B45309] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-maroon sm:w-auto sm:px-5 sm:py-3 sm:text-sm premium-focus"
                >
                  {visibleSlide.cta || 'Explore Divine Collection'}
                </Link>
                <Link
                  to="/products?tag=bestseller"
                  className={`hidden min-h-11 items-center justify-center rounded-lg border px-4 py-2.5 text-xs font-bold transition sm:inline-flex sm:px-5 sm:py-3 sm:text-sm premium-focus ${darkText ? 'border-maroon bg-maroon text-white hover:bg-[#B45309]' : 'border-white bg-white text-maroon hover:bg-white'}`}
                >
                  Shop Featured Products
                </Link>
              </div>
            </div>
          </div>
          )}

          {canNavigateSlides && (
            <>
              <button
                type="button"
                onClick={goToPreviousSlide}
                className="absolute left-4 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/86 text-brand-primary shadow-md backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:flex"
                aria-label="Previous hero slide"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goToNextSlide}
                className="absolute right-4 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/86 text-brand-primary shadow-md backdrop-blur-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent sm:flex"
                aria-label="Next hero slide"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="absolute bottom-5 left-1/2 hidden max-w-[calc(100%-2rem)] -translate-x-1/2 items-center justify-center gap-2 sm:flex md:bottom-6 md:gap-2.5">
              {displaySlides.map((slide, i) => (
                <button
                  key={slide.id}
                  onClick={() => setSelectedIndex(i)}
                  className="group flex h-6 w-6 shrink-0 items-center justify-center rounded-full p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  aria-label={`Go to slide ${i + 1}`}
                  aria-current={selectedIndex === i ? 'true' : undefined}
                >
                  <span className={`h-[9px] w-[9px] rounded-full border-2 border-black shadow-[0_1px_4px_rgba(255,255,255,0.65)] transition-transform duration-200 ease-out group-hover:scale-110 sm:h-[11px] sm:w-[11px] md:h-3 md:w-3 ${
                    selectedIndex === i ? 'bg-black' : 'bg-white'
                  }`} aria-hidden="true" />
                </button>
              ))}
              </div>
            </>
          )}
        </div>
      </div>

    </section>
  );
};

export default HeroCarousel;
