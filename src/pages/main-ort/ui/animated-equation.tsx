import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { MathExpression } from '@/shared/ui';
import { equationBeats } from '../model/equation-beats';

export function AnimatedEquation({ formula }: { formula: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  const [replay, setReplay] = useState(0);
  const beats = equationBeats(formula);

  useEffect(() => {
    const element = root.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={root} className="animated-equation" data-ready={ready}>
      <span className="sr-only">
        <MathExpression value={formula} format="latex" />
      </span>
      <div key={replay} className="equation-sequence" aria-hidden="true">
        {beats.map((beat, index) => (
          <span
            className="equation-beat"
            key={index}
            style={{ animationDelay: `${String(index * 450)}ms` }}
          >
            <MathExpression value={`\\displaystyle{}${beat}`} format="latex" />
          </span>
        ))}
      </div>
      <div className="equation-controls">
        <button
          type="button"
          onClick={() => {
            setReady(true);
            setReplay((current) => current + 1);
          }}
        >
          <RotateCcw size={14} aria-hidden="true" />
          Повторить вычисление
        </button>
      </div>
    </div>
  );
}
