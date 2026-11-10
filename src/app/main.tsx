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
  if (
    import.meta.env.DEV &&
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
