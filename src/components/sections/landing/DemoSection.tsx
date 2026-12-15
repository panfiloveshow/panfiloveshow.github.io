import { lazy, startTransition, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { useNearViewport } from '@/hooks/useNearViewport';
import { Play } from 'lucide-react';
import { SECTION_IDS } from '@/lib/anchors';

const loadDemo = () =>
  import('@/components/primitives/OperationalWorkspaceDemo').then(module => ({
    default: module.OperationalWorkspaceDemo,
  }));

const LazyDemo = lazy(loadDemo);

export function DemoSection({ onOverview }: { onOverview: () => void }) {
  const demo = useRef<HTMLDivElement>(null);
  const prepared = useRef<ComponentType>(LazyDemo);
  const [Dashboard, setDashboard] = useState<ComponentType | null>(null);
  const visible = Dashboard !== null;
  const approaching = useNearViewport(demo);
  const near = useNearViewport(demo, visible, '0px');

  // Fetch the module on approach. React still builds the charts only at rest.
  useEffect(() => {
    if (!approaching) return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) return;
    void loadDemo().then(module => {
      prepared.current = module.default;
    }).catch(() => {
      // Keep the lazy fallback for a cold visit or failed preload.
    });
  }, [approaching]);

  useEffect(() => {
    if (!near || visible) return;
    let timer: number;
    const waitForPause = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const Component = prepared.current;
        startTransition(() => setDashboard(() => Component));
      }, 80);
    };
    waitForPause();
    window.addEventListener('scroll', waitForPause, { passive: true });
    return () => {
      window.removeEventListener('scroll', waitForPause);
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
          {Dashboard ? (
            <Suspense fallback={loading}>
              <Dashboard />
            </Suspense>
          ) : near && loading}
        </div>
      </div>
    </section>
  );
}
