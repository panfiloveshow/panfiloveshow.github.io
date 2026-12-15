import { useEffect, useState, type RefObject } from 'react';

// Load the heavier product widgets as the reader approaches them. A page
// opened at a fragment gets the same treatment as one reached by scrolling.
export function useNearViewport(ref: RefObject<Element | null>, once = true, rootMargin = '800px 0px') {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(entries => {
      const inView = entries[entries.length - 1].isIntersecting;
      setNear(inView);
      if (inView && once) observer.disconnect();
    }, { rootMargin });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, once, rootMargin]);
  return near;
}
