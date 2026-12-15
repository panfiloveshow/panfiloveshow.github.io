import { useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { LOGIN_URL, REGISTER_URL } from '@/lib/anchors';
import { track } from '@/lib/analytics';

const sections = [
  ['features', 'Прибыль по товарам'], ['how', 'Поставки'], ['wow', 'Подсказки ИИ'],
  ['demo', 'Интерфейс'], ['proof', 'Сценарии'], ['pricing', 'Тарифы'], ['faq', 'Вопросы'],
];

const DEEP_LINKS = [
  { label: 'Юнит-экономика', href: '/unit-economics/' },
  { label: 'Остатки и поставки', href: '/supply-planning/' },
  { label: 'SEO карточек', href: '/seo-cards/' },
  { label: 'Реклама и цены', href: '/advertising/' },
  { label: 'Отзывы и заявки', href: '/reviews/' },
  { label: 'Задачи и команда', href: '/team/' },
  { label: 'Sellico для Wildberries', href: '/wildberries/' },
  { label: 'Sellico для Ozon', href: '/ozon/' },
  { label: 'Sellico для Яндекс Маркета', href: '/yandex-market/' },
  { label: 'Сравнения инструментов', href: '/compare/' },
  { label: 'Sellico или Excel', href: '/compare/excel/' },
  { label: 'Sellico и парсеры ниш', href: '/compare/external-analytics/' },
  { label: 'Sellico или кабинеты площадок', href: '/compare/cabinets/' },
  { label: 'Калькулятор юнит-экономики', href: '/calculators/unit-economics/' },
  { label: 'Калькулятор ДРР', href: '/calculators/drr/' },
  { label: 'Калькулятор оборачиваемости', href: '/calculators/turnover/' },
  { label: 'Глоссарий продавца', href: '/glossary/' },
  { label: 'Контакты', href: '/contacts/' },
];

export function FlightNav() {
  const menu = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header className="flight-nav" hidden>
        <a href="#hero" className="brand-mark" aria-label="Sellico, наверх">
          <img src="/logo.svg" alt="" aria-hidden="true" width={44} height={44} />Sellico
        </a>
        <button type="button" className="flight-button light" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          Меню
        </button>
        <a className="flight-button" href={LOGIN_URL} onClick={() => track('cta_click_header_login')}>Войти</a>
      </header>
      <dialog className="flight-dialog menu-dialog" ref={menu} aria-label="Меню Sellico"
        onClick={event => { if (event.target === event.currentTarget) menu.current?.close(); }}>
        <div className="dialog-body">
          <button type="button" className="dialog-close" aria-label="Закрыть меню" onClick={() => menu.current?.close()}><X /></button>
          <nav aria-label="На этой странице" className="menu-primary">
            {sections.map(([id, label]) => (
              <a key={id} href={'#' + id} onClick={() => menu.current?.close()}>{label}</a>
            ))}
            <a className="flight-button" href={REGISTER_URL} onClick={() => track('cta_click_header_register')}>
              Попробовать бесплатно <ArrowRight aria-hidden="true" />
            </a>
          </nav>
          <nav className="menu-secondary" aria-label="Разделы сайта">
            {[...DEEP_LINKS, { label: 'Статьи', href: '/articles/' }, { label: 'Все возможности', href: '/features/' }].map(link => (
              <a key={link.href} href={link.href}>{link.label}</a>
            ))}
          </nav>
        </div>
      </dialog>
    </>
  );
}
