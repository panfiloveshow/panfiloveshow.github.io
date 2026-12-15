import { useCookieConsent } from '@/hooks/useCookieConsent';

export function CompactCookieBanner() {
  const { visible, saveChoice } = useCookieConsent(0);
  return visible ? (
    <div className="flight-consent-anchor">
      <div className="flight-consent" role="region" aria-label="Согласие на использование cookie">
        <a href="/privacy/" aria-label="Политика использования cookie и аналитики">Cookie и аналитика</a>
        <button type="button" onClick={() => saveChoice('accepted')}>Разрешить</button>
        <button type="button" onClick={() => saveChoice('declined')}>Отказать</button>
      </div>
    </div>
  ) : null;
}
