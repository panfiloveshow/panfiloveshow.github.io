import { lazy, Suspense, useRef } from 'react';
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
  const visible = useInView(demo, { once: true, margin: '800px 0px' });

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
          {visible && (
            <Suspense fallback={<div role="status">Загружаем интерфейс…</div>}>
              <OperationalWorkspaceDemo />
            </Suspense>
          )}
        </div>
      </div>
    </section>
  );
}
