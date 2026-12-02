import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useSettingsStore, type FestivalTheme } from '@/store/settingsStore';

let festivalStylesPromise: Promise<unknown> | undefined;

export function loadFestivalStyles(): Promise<unknown> {
  festivalStylesPromise ??= import('./festival.css').catch((error) => {
    festivalStylesPromise = undefined;
    throw error;
  });
  return festivalStylesPromise;
}

export const festivalCopy = {
  diwali: {
    name: 'Diwali', greeting: 'Shubh Deepavali', eyebrow: 'A little light, a lot of love',
    message: 'May the glow of every diya fill your home with happiness, your heart with peace, and your days with beautiful new beginnings.',
    detail: 'Diyas, candles & sparkling celebrations',
  },
  holi: {
    name: 'Holi', greeting: 'Happy Holi', eyebrow: 'From the heart of Braj',
    message: 'A little gulal, a little laughter, and a whole lot of love. May the colours of Braj fill your life with joy and togetherness.',
    detail: 'Gulal, balloons & playful pichkaris',
  },
};

export type FestivalSurface = 'storefront' | 'admin-dashboard';

export function useFestivalTheme(surface: FestivalSurface = 'storefront'): FestivalTheme {
  const theme = useSettingsStore(s => s.settings.festivalTheme);
  const { pathname } = useLocation();
  const allowedSurface = surface === 'admin-dashboard'
    ? /^\/admin\/dashboard\/?$/.test(pathname)
    : !/^\/(admin|email)(\/|-|$)/.test(pathname);
  const activeTheme = allowedSurface && (theme === 'diwali' || theme === 'holi') ? theme : 'none';

  useEffect(() => {
    if (activeTheme === 'none') return;
    void loadFestivalStyles().catch((error) => {
      console.error('Could not load festival styles.', error);
    });
  }, [activeTheme]);

  return activeTheme;
}
