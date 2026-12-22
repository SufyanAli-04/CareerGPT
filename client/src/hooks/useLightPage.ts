import { useEffect } from 'react';

/**
 * Marks <html> as a light-themed page while the calling component is mounted.
 *  - `lp-active` switches off the app's global dark/purple scrollbar rule (see index.css)
 *  - `ct-active` applies the cream page background and themed scrollbar (see styles/theme.css)
 * Both classes are removed on unmount, so dark pages are unaffected.
 */
export const useLightPage = () => {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('lp-active', 'ct-active');
    return () => root.classList.remove('lp-active', 'ct-active');
  }, []);
};
