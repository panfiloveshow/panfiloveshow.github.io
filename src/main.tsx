import { StrictMode, startTransition } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/globals.css';
import { track } from './lib/analytics';
import { registerAgentTools } from './lib/agent-tools';
import { SECTION_IDS } from './lib/anchors';

// On a direct visit, fetch the demo alongside the landing page. DemoSection
// still waits for the viewport to settle before rendering the dashboard.
if (location.pathname === '/' && location.hash === `#${SECTION_IDS.demo}`) {
  void import('@/components/primitives/OperationalWorkspaceDemo').catch(() => {
    // Keep the normal lazy loading path if the early request fails.
  });
}

const unregisterAgentTools = registerAgentTools();
if (import.meta.hot) import.meta.hot.dispose(unregisterAgentTools);

// В метрику уходит только тип ошибки. Тексты исключений могут содержать ПДн.
window.addEventListener('error', (event) => {
  if (import.meta.env.DEV) console.warn('[sellico] JS error', event.error);
  track('js_error', { type: 'error' });
});
window.addEventListener('unhandledrejection', (event) => {
  if (import.meta.env.DEV) console.warn('[sellico] Unhandled promise rejection', event.reason);
  track('js_error', { type: 'unhandledrejection' });
});

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

// Первый рендер — переход: пока грузится ленивый чанк страницы (над ним нет Suspense),
// React ничего не коммитит и пререндеренный HTML остаётся на экране. Иначе подвал
// на мгновение прыгает под шапку и обратно — CLS 0.7–1.0 на всех контентных страницах.
startTransition(() => {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
