import { useEffect, useRef, useState, type ReactNode } from 'react';

interface LazySectionProps {
  children: ReactNode;
  minHeightClass?: string;
  rootMargin?: string;
}

/**
 * Progressive IntersectionObserver wrapper for below-the-fold sections.
 * Shows a clean shimmer placeholder until near the viewport to keep initial DOM light.
 */
export function LazySection({
  children,
  minHeightClass = 'min-h-[260px]',
  rootMargin = '220px 0px',
}: LazySectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof window === 'undefined' || !('IntersectionObserver' in window)
  );

  useEffect(() => {
    if (visible || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return (
    <div ref={ref} className={visible ? 'transition-opacity duration-300 opacity-100' : minHeightClass}>
      {visible ? (
        children
      ) : (
        <div className="space-y-4" aria-hidden="true">
          <div className="h-7 w-56 rounded-lg ntrip-skeleton" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="aspect-[4/3] rounded-2xl ntrip-skeleton" />
            <div className="aspect-[4/3] rounded-2xl ntrip-skeleton" />
            <div className="hidden lg:block aspect-[4/3] rounded-2xl ntrip-skeleton" />
            <div className="hidden lg:block aspect-[4/3] rounded-2xl ntrip-skeleton" />
          </div>
        </div>
      )}
    </div>
  );
}
