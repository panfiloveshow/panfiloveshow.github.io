import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, ChevronDown, X } from 'lucide-react';
import { REGISTER_URL } from '@/lib/anchors';
import { track } from '@/lib/analytics';
import { LEGAL_DOCUMENTS, saveRegistrationPrefill } from '@/lib/legal';
import FAQ_ITEMS from '@/content/landing-faq.json';
import { Finale } from './FlightStory';

export function HelpAndStartSection() {
  const registration = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Введите корректный email.');
      return;
    }
    if (!consent) {
      setError('Подтвердите согласие на обработку данных.');
      return;
    }

    saveRegistrationPrefill(email);

    track('cta_click_final', { target: 'register' });
    window.location.href = REGISTER_URL;
  };

  return (
    <>
      <section id="faq" aria-labelledby="faq-title" className="product-section">
        <div className="product-inner faq-layout">
          <div>
            <h2 id="faq-title">Вопросы о подключении</h2>
            <p>Если у вас остались вопросы о тарифах, настройке или работе с площадками, напишите нам.</p>
            <a className="flight-button" href="mailto:hello@sellico.ru">Написать в поддержку <ArrowRight aria-hidden="true" /></a>
          </div>
          <div className="faq-list">
            {FAQ_ITEMS.map(({ question, answer }, index) => (
              <details key={question} open={index === 0} onToggle={event => {
                if (event.currentTarget.open) track('faq_open', { question });
              }}>
                <summary>{question}<ChevronDown size={20} aria-hidden="true" /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <Finale onStart={() => registration.current?.showModal()} />
      <dialog ref={registration} className="flight-dialog registration" aria-labelledby="registration-heading"
        onClick={event => { if (event.target === event.currentTarget) registration.current?.close(); }}>
        <div className="dialog-body">
          <button type="button" className="dialog-close" aria-label="Закрыть регистрацию" onClick={() => registration.current?.close()}><X /></button>
          <h2 id="registration-heading">Попробуйте Sellico бесплатно</h2>
          <p>3 дня без карты с момента создания рабочего пространства. Загрузка истории входит в этот срок.</p>
          <form onSubmit={submit}>
            <label htmlFor="final-email">Рабочий email</label>
            <input id="final-email" type="email" value={email} onChange={event => {
              setEmail(event.target.value);
              setError('');
            }} placeholder="name@company.ru" autoComplete="email" required />
            <label className="consent">
              <input type="checkbox" checked={consent} required onChange={event => {
                setConsent(event.target.checked);
                setError('');
              }} />
              <span>Даю <a href={LEGAL_DOCUMENTS.consent.path} target="_blank" rel="noopener noreferrer">согласие на обработку данных</a> (версия {LEGAL_DOCUMENTS.consent.version}) и ознакомлен с <a href={LEGAL_DOCUMENTS.privacy.path} target="_blank" rel="noopener noreferrer">политикой</a> (версия {LEGAL_DOCUMENTS.privacy.version}).</span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="flight-button">Подключить магазин <ArrowRight aria-hidden="true" /></button>
          </form>
        </div>
      </dialog>
    </>
  );
}
