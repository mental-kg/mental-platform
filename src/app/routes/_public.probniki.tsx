import { createFileRoute } from '@tanstack/react-router';
import { DiagnosticSelectionPage } from '@/pages/diagnostic';

export const Route = createFileRoute('/_public/probniki')({
  component: DiagnosticSelectionPage,
});
