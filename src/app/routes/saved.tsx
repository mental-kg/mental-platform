import { createFileRoute } from '@tanstack/react-router';
import { SavedPage } from '@/pages/saved';
import { pageHead } from '../lib/page-head';

export const Route = createFileRoute('/saved')({
  head: () => pageHead('Сохранённые', { noindex: true }),
  component: () => (
    <div className="platform-workspace">
      <SavedPage />
    </div>
  ),
});
