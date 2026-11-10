import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { env } from '@/shared/config';
import { Application } from './bootstrap/application';
import './styles/global.css';
import './styles/redesign.css';
import './styles/platform-shell.css';
const reportUnexpected = () =>
  window.dispatchEvent(new Event('mental:unexpected-error'));
window.addEventListener('error', reportUnexpected);
window.addEventListener('unhandledrejection', reportUnexpected);
async function bootstrap() {
  // Моки есть в разработке и в демо-сборке (--mode demo); в боевой сборке это условие ложно.
  if (
    (import.meta.env.DEV || import.meta.env.MODE === 'demo') &&
    (env.mocks || env.authMocks || env.diagnosticMocks)
  ) {
    const { startMocks } = await import('./mocks/browser');
    await startMocks();
  }
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing root element');
  createRoot(root).render(
    <StrictMode>
      <Application />
    </StrictMode>,
  );
}
void bootstrap().catch(() => {
  const root = document.getElementById('root');
  if (root)
    root.textContent =
      'Не удалось запустить приложение. Проверьте конфигурацию и обновите страницу.';
});
