import { installCompat } from './bootstrap/compat';
import { startErrorReporting } from './bootstrap/error-reporting';
import { reportClientError } from '@/shared/lib/client-errors';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Application } from './bootstrap/application';
import { initializeTheme } from '@/shared/lib/theme';
import './styles/global.css';
import './styles/redesign.css';
import './styles/platform-shell.css';
import './styles/learning.css';
import './styles/auth-page.css';
installCompat();
initializeTheme();
const reportUnexpected = () =>
  window.dispatchEvent(new Event('mental:unexpected-error'));
window.addEventListener('error', reportUnexpected);
window.addEventListener('unhandledrejection', reportUnexpected);
startErrorReporting();
async function bootstrap() {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker
      .getRegistrations()
      .catch(() => []);
    await Promise.allSettled(
      registrations
        .filter((registration) =>
          [
            registration.active,
            registration.waiting,
            registration.installing,
          ].some(
            (worker) =>
              worker &&
              new URL(worker.scriptURL).pathname.endsWith(
                '/mockServiceWorker.js',
              ),
          ),
        )
        .map((registration) => registration.unregister()),
    );
  }
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing root element');
  createRoot(root).render(
    <StrictMode>
      <Application />
    </StrictMode>,
  );
}
void bootstrap().catch((error: unknown) => {
  reportClientError(error);
  const root = document.getElementById('root');
  if (root)
    root.textContent =
      'Не удалось запустить приложение. Проверьте конфигурацию и обновите страницу.';
});
