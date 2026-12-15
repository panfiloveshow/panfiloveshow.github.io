import { ArrowRight, Play } from 'lucide-react';
import { LOGIN_URL, REGISTER_URL, SECTION_IDS } from '@/lib/anchors';
import { track } from '@/lib/analytics';
import { FlightArt } from './FlightArt';

export function Hero({ onOverview }: { onOverview?: () => void }) {
  return (
    <section id={SECTION_IDS.hero} className="flight-shot cover" aria-labelledby="hero-heading">
      <div className="flight-frame">
        <div className="flight-world">
          <FlightArt name="sky" sizes="100vw" className="landscape" priority />
          <div className="cover-title" aria-hidden="true">
            <img src="/logo.svg" alt="" aria-hidden="true" width={256} height={256} />Sellico
          </div>
          <FlightArt name="market" sizes="(max-width: 700px) 10vw, 5vw" />
          <FlightArt name="ozon" sizes="(max-width: 700px) 16vw, 10vw" />
          <FlightArt name="wb" sizes="(max-width: 700px) 20vw, 11vw" />
          <FlightArt name="plane" sizes="(max-aspect-ratio: 1/1) 96vw, 72vw" priority />
        </div>
      </div>
      <div className="flight-copy cover-copy">
        <h1 id="hero-heading"><span className="sr-only">Sellico. </span>Управляйте продажами на маркетплейсах</h1>
        <div className="flight-actions">
          <a className="flight-button" href={REGISTER_URL} onClick={() => track('cta_click_hero', { target: 'register' })}>
            Попробовать бесплатно <ArrowRight aria-hidden="true" />
          </a>
          <a className="flight-button light" href="/assets/video/sellico-overview.mp4" aria-haspopup="dialog" onClick={event => {
            if (!onOverview) return;
            event.preventDefault();
            track('cta_click_hero', { target: 'demo' });
            onOverview();
          }}>
            <Play aria-hidden="true" fill="currentColor" /> Смотреть обзор
          </a>
        </div>
        <div className="cover-foot">
          <span data-qa-text>3 дня без карты</span>
          <a href={LOGIN_URL} onClick={() => track('cta_click_header_login')}>Войти</a>
        </div>
      </div>
    </section>
  );
}
