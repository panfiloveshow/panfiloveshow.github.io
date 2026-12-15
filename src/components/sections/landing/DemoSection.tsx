import { lazy, startTransition, Suspense, useEffect, useRef, useState } from 'react';
import { useNearViewport } from '@/hooks/useNearViewport';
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
  // Warming up a screen ahead would lay out the dashboard during the robot's flight.
  const near = useNearViewport(demo, visible, '0px');

  // The first render builds a dashboard with charts and a table. Wait for
  // a pause in a swipe before mounting it; the canvas already reserves space.
  useEffect(() => {
    if (!near || visible) return;
    let position = window.scrollY;
    const mountWhenSettled = () => {
      const y = window.scrollY;
      if (y === position) {
        startTransition(() => setVisible(true));
        return;
      }
      position = y;
      timer = window.setTimeout(mountWhenSettled, 120);
    };
    let timer = window.setTimeout(mountWhenSettled, 120);
    return () => window.clearTimeout(timer);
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
