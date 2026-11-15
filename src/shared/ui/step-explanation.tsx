import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  accumulateFigureSteps,
  explanationSteps,
  type ExplanationStep,
  type Figure,
  type GraphSpec,
} from '../lib/math-visuals';
import { MathReferenceProvider } from './math-reference';
import { MathText } from './math-text';
import { GeometryFigure, InteractiveGraph } from './visual-canvas';
import { Button } from './button';
import './step-explanation.css';

export type StepExplanationProps = {
  figure?: Figure | undefined;
  graph?: GraphSpec | undefined;
  steps?: ExplanationStep[] | undefined;
  text: string;
  renderText?: (text: string) => ReactNode;
};
export default function StepExplanation({
  figure,
  graph,
  steps,
  text,
  renderText,
}: StepExplanationProps) {
  const allSteps = steps?.length ? steps : explanationSteps(text);
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState(false);
  const reduced = useReducedMotion();
  const current = Math.min(index, Math.max(0, allSteps.length - 1));
  const end = all ? allSteps.length - 1 : current;
  const state = figure
    ? accumulateFigureSteps(figure, allSteps, end)
    : undefined;
  const shown = all ? allSteps : allSteps.slice(current, current + 1);
  return (
    <MathReferenceProvider>
      <div className="step-explanation">
        {figure && (
          <GeometryFigure
            figure={figure}
            visible={state?.visible}
            step={state?.step}
          />
        )}
        {graph && <InteractiveGraph graph={graph} />}
        {allSteps.length > 1 && (
          <div className="step-explanation__heading">
            <span>
              Шаг {current + 1} из {allSteps.length}
            </span>
            <Button
              variant="ghost"
              onClick={() => {
                setAll(!all);
              }}
            >
              {all ? 'По шагам' : 'Показать всё'}
            </Button>
          </div>
        )}
        <div aria-live="polite" aria-atomic="true">
          {shown.map((step, i) => (
            <motion.div
              className="step-explanation__text"
              key={all ? i : current}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
            >
              {renderText ? (
                renderText(step.text)
              ) : (
                <p>
                  <MathText
                    text={step.text}
                    highlight={state?.step.highlight ?? []}
                  />
                </p>
              )}
            </motion.div>
          ))}
        </div>
        {!all && allSteps.length > 1 && (
          <>
            <div
              className="step-explanation__dots"
              aria-label="Шаги объяснения"
            >
              {allSteps.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Шаг ${String(i + 1)}`}
                  aria-current={i === current ? 'step' : undefined}
                  onClick={() => {
                    setIndex(i);
                  }}
                >
                  <span />
                </button>
              ))}
            </div>
            <div className="step-explanation__actions">
              <Button
                variant="outline"
                disabled={current === 0}
                onClick={() => {
                  setIndex(current - 1);
                }}
              >
                Назад
              </Button>
              <Button
                disabled={current === allSteps.length - 1}
                onClick={() => {
                  setIndex(current + 1);
                }}
              >
                Дальше
              </Button>
            </div>
          </>
        )}
      </div>
    </MathReferenceProvider>
  );
}
