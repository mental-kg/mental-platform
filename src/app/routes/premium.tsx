import { createFileRoute } from '@tanstack/react-router';
import { PremiumPage } from '@/pages/premium';

export const Route = createFileRoute('/premium')({
  component: () => (
    <div className="platform-workspace">
      <PremiumPage />
    </div>
  ),
});
