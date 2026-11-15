import { Miki } from '@/shared/ui/miki';

export function DiagnosticTransitionScreen({
  active,
  result = false,
}: {
  active: boolean;
  result?: boolean;
}) {
  return (
    <div
      className="diagnostic-section-transition"
      data-active={active}
      role={active ? 'status' : undefined}
      aria-label={
        result
          ? 'Загружаем результат пробника'
          : 'Переходим к следующему разделу'
      }
      aria-busy={active}
      aria-hidden={!active}
      inert={!active}
    >
      <div className="diagnostic-section-transition__content">
        <Miki
          state="thinking"
          size={144}
          frame="platform"
          paused={!active}
          label="Мики"
        />
        <p>{result ? 'Загружаем результат…' : 'Загружаем следующий раздел…'}</p>
      </div>
    </div>
  );
}
