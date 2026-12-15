import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { REGISTER_URL, SECTION_IDS } from '@/lib/anchors';
import { track } from '@/lib/analytics';
import { EnterpriseImplementationForm } from './EnterpriseImplementationForm';
import { useBillingPrices } from '@/hooks/useBillingPrices';
import pricingCatalog from '@/content/pricing.json';
import './pricing.css';

const { plans, trial } = pricingCatalog;
const initialPlan = plans.find(plan => plan.featured) ?? plans[0];

export function PricingSection() {
  const priceFor = useBillingPrices();
  const [selected, setSelected] = useState(initialPlan);
  const [enterpriseFormOpen, setEnterpriseFormOpen] = useState(false);
  const enterprise = selected.id === 'enterprise';
  const previous = plans[plans.indexOf(selected) - 1];

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('enterprise') === '1') {
      setSelected(plans.find(plan => plan.id === 'enterprise') ?? initialPlan);
      setEnterpriseFormOpen(true);
    }
  }, []);

  function choosePlan() {
    track('pricing_select', { plan: selected.name });
    if (enterprise) setEnterpriseFormOpen(true);
  }

  return (
    <section id={SECTION_IDS.pricing} className="product-section plans-section" aria-labelledby="plans-heading">
      <div className="product-inner fare-layout">
        <div className="fare-picker">
          <h2 id="plans-heading">Тарифы Sellico</h2>
          <p>{trial.days} дня бесплатно без карты</p>

          <fieldset className="fare-options">
            <legend className="sr-only">Выберите тариф. Стоимость указана за месяц.</legend>
            {plans.map(plan => (
              <label key={plan.id} className="fare-option">
                <input className="sr-only" type="radio" name="sellico-plan" value={plan.id}
                  checked={selected.id === plan.id} onChange={() => setSelected(plan)} aria-controls="fare-details" />
                <img className="fare-icon" alt="" aria-hidden="true" loading="lazy"
                  sizes="(max-width: 365px) 24vw, (max-width: 510px) 20vw, (max-width: 800px) min(22vw, 130px), 11vw"
                  srcSet={`/assets/flight/fare-${plan.id}-288.webp 288w, /assets/flight/fare-${plan.id}-600.webp 600w`}
                  src={`/assets/flight/fare-${plan.id}-600.webp`} />
                <span className="fare-name">
                  <strong>{plan.name}</strong>
                  <span>{plan.description}</span>
                </span>
                <span className="fare-amount">{priceFor(plan.name, plan.price)}</span>
                <span className="fare-check" aria-hidden="true"><Check /></span>
              </label>
            ))}
          </fieldset>

          <div className="fare-links">
            <a href="/pricing/">Сравнить тарифы <ArrowRight size={20} aria-hidden="true" /></a>
            <details>
              <summary>Условия и лимиты <ChevronDown size={18} aria-hidden="true" /></summary>
              <p>Пробный период начинается с создания рабочего пространства и включает загрузку истории.
                Лимиты на это время — {trial.limits.stores} подключение, {trial.limits.skus} товаров и {trial.limits.users} пользователя.</p>
              <p>Каждый подключённый по API кабинет магазина считается отдельно.
                Лимит товаров общий для всех магазинов рабочего пространства.</p>
              <p>Остаток генераций и аудитов SEO и условия обновления квоты можно проверить в кабинете.
                Ежемесячное пополнение не предусмотрено условиями на этой странице.</p>
              <p>Цены базовые. Итоговая сумма появится в кабинете до оплаты.</p>
            </details>
          </div>
        </div>

        <article id="fare-details" className="fare-ticket" data-plan={selected.id} aria-labelledby="fare-title" aria-live="polite" aria-atomic="true">
          <div className="ticket-sky">
            <img className="ticket-background" src="/assets/flight/alps-960.webp" loading="lazy" alt="" />
            <img className="ticket-aircraft" key={selected.id} alt="" aria-hidden="true" loading="lazy"
              onLoad={event => event.currentTarget.classList.add('loaded')}
              src={selected.id === 'business' ? '/assets/flight/plane-800.webp' : `/assets/flight/fare-${selected.id}-600.webp`} />
            <h3 id="fare-title">{selected.name}</h3>
            <p>{priceFor(selected.name, selected.price)}</p>
            <span>в месяц</span>
          </div>

          {enterprise ? (
            <div className="ticket-custom">
              <strong>По договору</strong>
              <span>Подключения, пользователи и товары</span>
            </div>
          ) : (
            <dl className="ticket-limits">
              {selected.scale.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          )}

          <div className="ticket-includes">
            <h4>{selected.inherits && previous ? `Всё из тарифа «${previous.name}» и ещё` : 'Что входит в тариф'}</h4>
            <ul>
              {selected.landingFeatures.map(item => (
                <li key={item}><Check size={21} aria-hidden="true" />{item}</li>
              ))}
            </ul>
            {enterprise ? (
              <button type="button" className="flight-button" aria-haspopup="dialog" onClick={choosePlan}>
                {selected.cta} <ArrowRight aria-hidden="true" />
              </button>
            ) : (
              <a className="flight-button" href={`${REGISTER_URL}?plan=${selected.id}`} onClick={choosePlan}>
                {selected.cta} <ArrowRight aria-hidden="true" />
              </a>
            )}
          </div>
        </article>
      </div>
      {enterpriseFormOpen && typeof document !== 'undefined'
        ? createPortal(<EnterpriseImplementationForm onClose={() => setEnterpriseFormOpen(false)} />, document.body)
        : null}
    </section>
  );
}
