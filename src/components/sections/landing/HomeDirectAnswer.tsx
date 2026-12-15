import { lazy, Suspense, useRef } from 'react';
import { useNearViewport } from '@/hooks/useNearViewport';
import homeAnswer from '@/content/home-answer.json';

const HeroBanner = lazy(() => import('./HeroBanner').then(module => ({ default: module.HeroBanner })));

const marketplaces = [
  { name: 'Wildberries', slug: 'wildberries' },
  { name: 'Ozon', slug: 'ozon' },
  { name: 'Яндекс Маркет', slug: 'yandex-market' },
];

export function HomeDirectAnswer() {
  const banner = useRef<HTMLDivElement>(null);
  const near = useNearViewport(banner);
  return (
    <section data-direct-answer="" aria-labelledby="home-direct-answer-title" className="product-section">
      <div className="product-inner overview-layout">
        <div>
          <h2 id="home-direct-answer-title">{homeAnswer.title}</h2>
          <p>{homeAnswer.text}</p>
          <nav className="marketplace-links" aria-label="Возможности по маркетплейсам">
            {marketplaces.map(({ slug, name }) => (
              <a key={slug} href={`/${slug}/`}>
                <img src={`/brand/marketplaces/${slug}.svg`} width={26} height={26} alt="" aria-hidden="true" />
                {name}
              </a>
            ))}
          </nav>
        </div>
        <div className="promo-slot" ref={banner}>
          {near && <Suspense fallback={null}><HeroBanner /></Suspense>}
        </div>
      </div>
    </section>
  );
}
