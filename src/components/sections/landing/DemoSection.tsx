import { lazy, startTransition, Suspense, useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { Play } from 'lucide-react';
import { SECTION_IDS } from '@/lib/anchors';

const OperationalWorkspaceDemo = lazy(() =>
  import('@/components/primitives/OperationalWorkspaceDemo').then(module => ({
    default: module.OperationalWorkspaceDemo,
  })),
);

export function DemoSection({ onOverview }: { onOverview: () => void }) {
  const demo = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const near = useInView(demo, { once: visible, margin: '800px 0px' });

  // The first render builds a dashboard with charts and a table. Wait for
  // a pause in a swipe before mounting it; the canvas already reserves space.
  useEffect(() => {
    if (!near || visible) return;
    const show = () => startTransition(() => setVisible(true));
    if (window.matchMedia('(min-width: 1025px) and (pointer: fine)').matches) {
      show();
      return;
    }
    let timer: number;
    const defer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(show, 120);
    };
    defer();
    window.addEventListener('scroll', defer, { passive: true });
    return () => {
      window.removeEventListener('scroll', defer);
      window.clearTimeout(timer);
    };
  }, [near, visible]);

  const loading = <div role="status">Загружаем интерфейс…</div>;
  return (
    <section id={SECTION_IDS.demo} className="product-section demo-section">
      <div className="product-inner demo-layout">
        <div>
          <h2>Попробуйте Sellico в деле</h2>
          <p>Откройте финансы, загляните в отзывы или создайте задачу для коллеги. В демоверсии можно работать с примерами без регистрации.</p>
          <button type="button" className="flight-button" onClick={onOverview} aria-haspopup="dialog">
            <Play fill="currentColor" aria-hidden="true" /> Смотреть обзор
          </button>
        </div>
        <div className="demo-canvas" ref={demo}>
          {visible ? (
            <Suspense fallback={loading}>
              <OperationalWorkspaceDemo />
            </Suspense>
          ) : near && loading}
        </div>
      </div>
    </section>
  );
}
