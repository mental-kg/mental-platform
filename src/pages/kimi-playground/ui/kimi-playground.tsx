import {
  Kimi,
  isOneShot,
  useKimi,
  type KimiState,
} from '@/shared/ui/animated-kimi';

/** Страница для проверки всех состояний. Можно повесить на /dev/kimi. */
const STATES: KimiState[] = [
  'idle',
  'hello',
  'thinking',
  'talking',
  'correct',
  'wrong',
  'celebrate',
  'sleep',
];

export function KimiPlayground() {
  const { ref, state, play, set } = useKimi();
  return (
    <div
      data-testid="kimi-playground"
      style={{ display: 'grid', placeItems: 'center', gap: 24, padding: 40 }}
    >
      <Kimi ref={ref} state={state} size={240} trackPointer />
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          justifyContent: 'center',
        }}
      >
        {STATES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              if (isOneShot(s)) play(s);
              else set(s);
            }}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
