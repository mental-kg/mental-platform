import { useMemo, useState } from 'react';
import { Coordinates, Line, Mafs, MovablePoint, Plot, Point, Text } from 'mafs';
import type { GraphSpec, Pt } from '../lib/math-visuals';
import { compileGraphExpression } from '../lib/graph-expression';
import 'mafs/core.css';
import './geometry.css';
import { useMathReference } from './math-reference';
import './interactive-graph.css';

export default function InteractiveGraph({ graph }: { graph: GraphSpec }) {
  const { active } = useMathReference();
  const compiled = useMemo(() => {
    try {
      return {
        functions: (graph.functions ?? []).map((f) => ({
          ...f,
          evaluate: compileGraphExpression(f.fn),
        })),
        error: false,
      };
    } catch {
      return { functions: [], error: true };
    }
  }, [graph.functions]);
  const [positions, setPositions] = useState<Record<string, Pt>>({});
  const points = (graph.points ?? []).map((point) => {
    const at = positions[point.id] ?? point.at;
    const fn =
      point.onFunction !== undefined
        ? compiled.functions[point.onFunction]?.evaluate
        : undefined;
    const y = fn?.(at[0]);
    return {
      ...point,
      at: y !== undefined && Number.isFinite(y) ? ([at[0], y] as Pt) : at,
    };
  });
  return (
    <div className="interactive-graph" aria-label="Интерактивный график">
      {compiled.error ? (
        <p role="alert">
          Не удалось построить график: проверьте запись формулы.
        </p>
      ) : (
        <>
          <Mafs
            height={300}
            pan={false}
            zoom={false}
            viewBox={{ x: graph.x, y: graph.y, padding: 0.3 }}
          >
            <Coordinates.Cartesian />
            {compiled.functions.map((fn, i) => (
              <Plot.OfX
                key={i}
                y={fn.evaluate}
                color={
                  fn.color === 'muted'
                    ? 'var(--geo-muted)'
                    : 'var(--geo-accent)'
                }
              />
            ))}
            {graph.segments?.map(([a, b], i) => {
              const from = points.find((p) => p.id === a),
                to = points.find((p) => p.id === b);
              return from && to ? (
                <Line.Segment
                  key={i}
                  point1={from.at}
                  point2={to.at}
                  color="var(--geo-line)"
                />
              ) : null;
            })}
            {points.map((p) => (
              <g
                key={p.id}
                role="group"
                aria-label={`Точка ${p.id}`}
                data-point-id={p.id}
                data-highlighted={active === p.id}
              >
                {p.movable ? (
                  <MovablePoint
                    point={p.at}
                    color="var(--geo-accent)"
                    onMove={(at) => {
                      setPositions((current) => ({ ...current, [p.id]: at }));
                    }}
                    constrain={([x, y]) => {
                      x = Math.min(graph.x[1], Math.max(graph.x[0], x));
                      y = Math.min(graph.y[1], Math.max(graph.y[0], y));
                      if (p.onFunction !== undefined) {
                        const nextY =
                          compiled.functions[p.onFunction]?.evaluate(x);
                        return nextY !== undefined &&
                          Number.isFinite(nextY) &&
                          nextY >= graph.y[0] &&
                          nextY <= graph.y[1]
                          ? [x, nextY]
                          : p.at;
                      }
                      if (p.constrain === 'x') return [x, p.at[1]];
                      if (p.constrain === 'y') return [p.at[0], y];
                      return [x, y];
                    }}
                  />
                ) : (
                  <Point x={p.at[0]} y={p.at[1]} color="var(--geo-line)" />
                )}
                <Text x={p.at[0]} y={p.at[1]} attach="ne" attachDistance={18}>
                  {p.id}
                </Text>
              </g>
            ))}
          </Mafs>
          {points.some((p) => p.movable) && (
            <p className="interactive-graph__hint">
              Перетаскивайте точку или выберите её клавишей Tab и используйте
              стрелки.
            </p>
          )}
          {graph.showReadout && (
            <div className="interactive-graph__readout" aria-live="polite">
              {points
                .filter((p) => p.movable)
                .map((p) => (
                  <output key={p.id} aria-label={`Координаты ${p.id}`}>
                    {p.id}: ({p.at[0].toFixed(2)}; {p.at[1].toFixed(2)})
                  </output>
                ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
