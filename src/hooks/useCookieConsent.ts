import { useLayoutEffect, useState } from 'react';
import {
  bootstrapAnalytics,
  saveAnalyticsConsent,
  subscribeAnalyticsConsentSettings,
} from '@/lib/analytics';

export function useCookieConsent(delay: number) {
  const [visible, setVisible] = useState(false);

  useLayoutEffect(() => {
    const t = setTimeout(() => {
      if (bootstrapAnalytics()) setVisible(true);
    }, delay);
    const unsubscribe = subscribeAnalyticsConsentSettings(() => setVisible(true));

    return () => {
      clearTimeout(t);
      unsubscribe();
    };
  }, [delay]);

  const saveChoice = (choice: 'accepted' | 'declined') => {
    setVisible(false);
    saveAnalyticsConsent(choice);
  };

  return { visible, saveChoice };
}
