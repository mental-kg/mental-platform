import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '@/pages/settings';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/settings')({
  head: () => pageHead('Настройки', { noindex: true }),
  component: () => (
    <div className="platform-workspace">
      <SettingsPage />
    </div>
  ),
});
