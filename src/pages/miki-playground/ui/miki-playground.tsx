import { useState } from 'react';
import { Miki, MIKI_STATES, type MikiState } from '@/shared/ui/miki';

export function MikiPlayground() {
  const [state, setState] = useState<MikiState>('idle');
  const [run, setRun] = useState(0);
  return (
    <div
      data-testid="miki-playground"
      style={{ display: 'grid', placeItems: 'center', gap: 24, padding: 40 }}
    >
      <Miki
        state={state}
        size={240}
        replayKey={run}
        onDone={() => {
          setState('idle');
        }}
        trackPointer
        mouth
      />
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          justifyContent: 'center',
        }}
      >
        {MIKI_STATES.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={state === option}
            onClick={() => {
              setState(option);
              setRun((count) => count + 1);
            }}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
