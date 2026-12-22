import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * New page = start at the top. Back/forward (POP) keeps the browser's own scroll restoration,
 * and in-page links (#hash) scroll to their target instead.
 */
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (hash || type === 'POP') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash, type]);
  return null;
};

export default ScrollToTop;
