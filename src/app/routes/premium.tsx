import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PremiumPage } from '@/pages/premium';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/premium')({
  head: () => pageHead('Подписка', { noindex: true }),
  // Finik возвращает ученика на /premium?order=<номер заказа>.
  validateSearch: z.object({
    order: z.uuid().optional().catch(undefined),
  }),
  component: Page,
});

function Page() {
  const { order } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="platform-workspace">
      <PremiumPage
        orderId={order}
        onOrder={(orderId) =>
          navigate({ search: { order: orderId }, replace: true })
        }
      />
    </div>
  );
}
