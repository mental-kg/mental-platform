import { createFileRoute } from '@tanstack/react-router';
import { AccountPreviewPage } from '@/pages/account-preview';
import { env } from '@/shared/config';

export const Route = createFileRoute('/ranking')({
  beforeLoad: async () => {
    if (import.meta.env.DEV && env.accountPreview) {
      const { startMocks } = await import('../mocks/browser');
      await startMocks();
    }
  },
  component: Page,
});
function Page() {
  if (env.accountPreview) return <AccountPreviewPage view="ranking" />;
  return <AccountPreviewPage view="ranking" />;
}
