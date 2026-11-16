import { createFileRoute } from '@tanstack/react-router';
import { PremiumPage } from '@/pages/premium';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/premium')({
  head: () => pageHead('Подписка'),
  component: () => (
    <div className="platform-workspace">
      <PremiumPage />
    </div>
  ),
});
