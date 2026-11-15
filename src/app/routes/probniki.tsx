import { createFileRoute } from '@tanstack/react-router';
import { DiagnosticAccountPage } from '@/pages/diagnostic';

export const Route = createFileRoute('/probniki')({
  component: DiagnosticAccountPage,
});
