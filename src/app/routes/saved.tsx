import { createFileRoute } from '@tanstack/react-router';
import { SavedPage } from '@/pages/saved';

export const Route = createFileRoute('/saved')({
  component: () => (
    <div className="platform-workspace">
      <SavedPage />
    </div>
  ),
});
