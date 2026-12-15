import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { SECTION_IDS } from '@/lib/anchors';
import { track } from '@/lib/analytics';
import { FlightArt, FlightShot } from './FlightArt';
import { Hero } from './Hero';
import { useFlight } from './useFlight';

const chapters = [
  {
    id: SECTION_IDS.features, subject: 'profit', backdrop: 'alps',
    title: 'Сколько приносит каждый товар',
    text: 'Сравните прибыль по товарам на Wildberries, Ozon и Яндекс Маркете с учётом себестоимости, комиссий, логистики и рекламы.',
    link: '/unit-economics/', action: 'Юнит-экономика',
  },
  {
    id: SECTION_IDS.how, subject: 'van', backdrop: 'valley',
    title: 'Когда пора пополнить склад',
    text: 'Посмотрите, на сколько дней хватит запаса. Sellico рассчитает объём поставки по остаткам и темпу продаж.',
    link: '/supply-planning/', action: 'Планирование поставок',
  },
  {
    id: SECTION_IDS.wow, subject: 'assistant', backdrop: 'dawn',
    title: 'ИИ поможет выбрать следующий шаг',
    text: 'Sellico подскажет, какие товары пополнить и где пересмотреть рекламу. Поставьте задачу коллеге и следите за сроками в том же кабинете.',
    link: '#demo', action: 'Смотреть интерфейс',
  },
] as const;

export function FlightStory({ onOverview }: { onOverview: () => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  useFlight(trackRef);

  return (
    <div ref={trackRef} className="flight-track">
      <Hero onOverview={onOverview} />
      {chapters.map(({ id, subject, backdrop, title, text, action, link }) => (
        <FlightShot key={id} id={id} scenery={backdrop} className={`scene-${subject}`}>
          <div className="flight-frame" aria-hidden="true">
            <div className="flight-world">
              {subject === 'profit' && <FlightArt name="ozon" sizes="9vw" lazy />}
              <FlightArt name={subject} className="subject"
                sizes={subject === 'van' ? '(max-aspect-ratio: 6/5) min(96vw, 66svh), min(53vw, 93svh)' :
                  '(max-aspect-ratio: 6/5) min(80vw, 48svh), min(46vw, 80svh)'} lazy />
              {subject === 'van' && <FlightArt name="market" sizes="8vw" lazy />}
            </div>
          </div>
          <div className="flight-copy chapter-copy">
            <h2 id={id + '-heading'}>{title}</h2>
            <p>{text}</p>
            <a className="flight-button" href={link} onClick={() => track('feature_open', { target: id })}>
              {action} <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </FlightShot>
      ))}
      <picture className="flight-horizon">
        <source type="image/avif" media="(max-width: 1024px), (pointer: coarse)" srcSet="/assets/flight/cloud-960.avif" />
        <source media="(max-width: 1024px), (pointer: coarse)" srcSet="/assets/flight/cloud-960.webp" />
        <source type="image/avif" srcSet="/assets/flight/cloud-1920.avif" />
        <img className="flight-clouds" src="/assets/flight/cloud-1920.webp" loading="lazy" alt="" />
      </picture>
    </div>
  );
}

export function Finale({ onStart }: { onStart: () => void }) {
  return (
    <section id={SECTION_IDS.cta} className="flight-shot finale" aria-labelledby="finale-heading">
      <div className="flight-frame" aria-hidden="true">
        <FlightArt name="airfield" sizes="(max-aspect-ratio: 4/5) 126svh, 100vw" lazy />
        <FlightArt name="departure" sizes="(max-width: 700px) 36vw, 18vw" lazy />
      </div>
      <div className="flight-copy">
        <h2 id="finale-heading">Подключите первый магазин</h2>
        <button type="button" className="flight-button" aria-haspopup="dialog" onClick={onStart}>
          Попробовать бесплатно <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
