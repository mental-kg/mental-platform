import { useState } from 'react';
import { MathText, MathExpression } from '@/shared/ui';
import type { PlanTheoryStep } from '@/entities/study-plan';

// These diagrams explain supplied theory; assessment keys never enter this component.
export function PlanTheory({ step }: { step: PlanTheoryStep }) {
  const [parts, setParts] = useState(2);
  const [detail, setDetail] = useState(1);
  const [reversed, setReversed] = useState(false);
  return (
    <div className="plan-theory-layout">
      <div className="plan-learning-visual">
        {step.scene === 'fraction' ? (
          <>
            <svg
              viewBox="0 0 400 270"
              role="img"
              aria-label={`${String(parts)} из 8 равных частей, ${String(parts * 12.5)}% целого`}
            >
              {Array.from({ length: 8 }, (_, i) => (
                <rect
                  className="plan-fraction-piece"
                  key={i}
                  x={44 + (i % 4) * 80}
                  y={40 + Math.floor(i / 4) * 78}
                  width="72"
                  height="68"
                  rx="8"
                  fill={i < parts ? 'var(--primary)' : 'var(--background)'}
                  stroke={i < parts ? 'var(--primary)' : 'var(--border)'}
                  strokeWidth="2"
                />
              ))}
              {step.stage === 1 && (
                <path
                  className="plan-diagram-line"
                  d="M44 204v12h312v-12"
                  fill="none"
                  stroke="var(--selection-text)"
                  strokeWidth="2"
                />
              )}
            </svg>
            <div className="plan-theory-formula">
              <MathExpression
                format="latex"
                displayMode
                value={
                  step.stage === 0
                    ? `\\frac{${String(parts)}}{8}`
                    : step.stage === 1
                      ? `\\frac{${String(parts)}}{8} = \\frac{${String(parts / 2)}}{4}`
                      : `\\frac{${String(parts)}}{8} = ${String(parts * 12.5)}\\%`
                }
              />
            </div>
            <label className="plan-diagram-control">
              Выделите части <output>{parts} из 8</output>
              <input
                aria-label="Количество частей"
                type="range"
                min="0"
                max="8"
                step={step.stage === 1 ? 2 : 1}
                value={parts}
                onChange={(event) => {
                  setParts(Number(event.target.value));
                }}
              />
            </label>
            {step.stage === 2 && (
              <div className="plan-percent-bar" aria-hidden="true">
                <span style={{ transform: `scaleX(${String(parts / 8)})` }} />
              </div>
            )}
          </>
        ) : step.scene === 'reading' ? (
          <>
            <svg viewBox="0 0 400 130" aria-hidden="true">
              <path
                className="plan-diagram-line"
                d="M200 35v42M85 105V77h230v28"
                fill="none"
                stroke="var(--selection-border)"
                strokeWidth="3"
              />
              <rect
                x="135"
                y="12"
                width="130"
                height="44"
                rx="8"
                fill="var(--selection-text)"
              />
              <text x="200" y="40" textAnchor="middle" fill="white">
                Главная мысль
              </text>
              {[85, 200, 315].map((x, i) => (
                <circle
                  key={x}
                  cx={x}
                  cy="105"
                  r="15"
                  fill={
                    detail === i + 1
                      ? 'var(--primary)'
                      : 'var(--selection-soft)'
                  }
                />
              ))}
            </svg>
            <div className="plan-reading-example">
              {step.labels.map((label, i) => (
                <button
                  key={label}
                  className={i === 0 || i === detail ? 'is-highlighted' : ''}
                  onClick={() => {
                    if (i > 0) setDetail(i);
                  }}
                  aria-pressed={i === 0 || detail === i}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="plan-diagram-hint">
              Нажмите на деталь: она поддерживает общую мысль.
            </p>
          </>
        ) : (
          <>
            <svg
              viewBox="0 0 400 260"
              role="img"
              aria-label={
                reversed
                  ? 'Гнездо — дом для птицы. Улей — дом для пчелы.'
                  : 'Птица живёт в гнезде. Пчела живёт в улье.'
              }
            >
              {[0, 1].map((row) => (
                <g
                  key={row}
                  className="plan-analogy-row"
                  style={{ animationDelay: `${String(row * 130)}ms` }}
                >
                  <rect
                    x="20"
                    y={35 + row * 125}
                    width="110"
                    height="70"
                    rx="12"
                    fill="var(--selection-soft)"
                  />
                  <rect
                    x="270"
                    y={35 + row * 125}
                    width="110"
                    height="70"
                    rx="12"
                    fill="var(--selection-soft)"
                  />
                  <text x="75" y={77 + row * 125} textAnchor="middle">
                    {step.labels[row * 2 + (reversed ? 1 : 0)]}
                  </text>
                  <text x="325" y={77 + row * 125} textAnchor="middle">
                    {step.labels[row * 2 + (reversed ? 0 : 1)]}
                  </text>
                  <path
                    className="plan-diagram-line"
                    d={`M143 ${String(82 + row * 125)}h110m-9 -6 9 6-9 6`}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="3"
                  />
                  <text
                    className="plan-diagram-relation"
                    x="200"
                    y={62 + row * 125}
                    textAnchor="middle"
                  >
                    {reversed ? 'дом для' : step.labels[4]}
                  </text>
                </g>
              ))}
            </svg>
            <button
              className="plan-diagram-switch"
              onClick={() => {
                setReversed(!reversed);
              }}
            >
              Поменять порядок слов
            </button>
            <p className="plan-diagram-hint">
              {reversed
                ? 'Порядок изменился — изменилось и описание связи.'
                : 'Обе пары связаны одинаково. Сохраните направление.'}
            </p>
          </>
        )}
      </div>
      <div className="plan-theory-copy">
        <h2 tabIndex={-1}>{step.title}</h2>
        <p>
          {step.scene === 'fraction' ? (
            <MathText text={step.body} />
          ) : (
            step.body
          )}
        </p>
      </div>
    </div>
  );
}
