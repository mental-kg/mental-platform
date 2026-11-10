import { createFileRoute } from '@tanstack/react-router';
import {
  DiagnosticSelectionPage,
  DiagnosticStartPage,
} from '@/pages/diagnostic';
import { variantSchema } from '@/entities/diagnostic';
export const Route = createFileRoute('/_public/ort/')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { variant?: 'short' | 'full' } => {
    const parsed = variantSchema.safeParse(search.variant);
    return parsed.success ? { variant: parsed.data } : {};
  },
  component: Page,
});
function Page() {
  const { variant } = Route.useSearch();
  return variant ? (
    <DiagnosticStartPage key={variant} variant={variant} />
  ) : (
    <DiagnosticSelectionPage />
  );
}
