import { env } from '@/shared/config';
import { track } from '@/shared/lib/analytics';
import { Button } from '@/shared/ui';

export function SupportLink() {
  return env.supportUrl ? (
    <Button variant="outline" asChild>
      <a
        href={env.supportUrl}
        onClick={() => {
          track('pay_click', { placement: 'support' });
        }}
      >
        Написать в поддержку
      </a>
    </Button>
  ) : null;
}
