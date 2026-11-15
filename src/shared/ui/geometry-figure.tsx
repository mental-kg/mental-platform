import { useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Figure, FigureStep, Pt } from '../lib/math-visuals';
import { MathText } from './math-text';
import { useMathReference } from './math-reference';
import { GeometryViewer } from './geometry-viewer';
import './geometry.css';

export type GeometryFigureProps = {
  figure: Figure;
  step?: FigureStep | undefined;
  visible?: Set<string> | undefined;
  highlighted?: Set<string>;
  interactive?: boolean;
};
const normalized = (value: string) =>
  value.replace(/\s|[-_]/g, '').toLowerCase();

export default function GeometryFigure({
  figure,
  step,
  visible,
  highlighted,
  interactive = true,
}: GeometryFigureProps) {
  const reduced = useReducedMotion();
  const { active } = useMathReference();
  const [open, setOpen] = useState(false);
  const layout = useMemo(() => {
    const points = Object.values(figure.points);
    const extents = [...points];
    for (const c of figure.circles ?? []) {
      const p = figure.points[c.center];
      if (p) extents.push([p[0] - c.r, p[1] - c.r], [p[0] + c.r, p[1] + c.r]);
    }
    const minX = Math.min(...extents.map((p) => p[0]));
    const minY = Math.min(...extents.map((p) => p[1]));
    const maxX = Math.max(...extents.map((p) => p[0]));
    const maxY = Math.max(...extents.map((p) => p[1]));
    const scale = Math.min(
      300 / Math.max(maxX - minX, 1),
      230 / Math.max(maxY - minY, 1),
    );
    const map = ([x, y]: Pt): Pt => [
      230 + (x - (minX + maxX) / 2) * scale,
      175 - (y - (minY + maxY) / 2) * scale,
    ];
    const mapped = Object.fromEntries(
      Object.entries(figure.points).map(([id, p]) => [id, map(p)]),
    );
    const center: Pt = [
      points.reduce((sum, p) => sum + map(p)[0], 0) / points.length,
      points.reduce((sum, p) => sum + map(p)[1], 0) / points.length,
    ];
    return { points: mapped, center, scale };
  }, [figure]);
  function isHighlighted(id: string, aliases: string[] = []) {
    return (
      highlighted?.has(id) ||
      step?.highlight?.includes(id) ||
      Boolean(
        active &&
        [id, ...aliases].some(
          (name) => normalized(name) === normalized(active),
        ),
      )
    );
  }
  let sequence = 0;
  function element(id: string, shape: ReactNode, aliases: string[] = []) {
    if (visible && !visible.has(id) && !step?.show?.includes(id)) return null;
    const lit = isHighlighted(id, aliases);
    const dim = !lit && step?.dim?.includes(id);
    return (
      <motion.g
        key={id}
        data-figure-id={id}
        data-highlighted={lit}
        data-dimmed={Boolean(dim)}
        style={{ color: lit ? 'var(--geo-accent)' : 'var(--geo-line)' }}
        initial={false}
        animate={{ opacity: dim ? 0.25 : 1, strokeWidth: lit ? 4 : 2.5 }}
        transition={{ duration: reduced ? 0 : 0.2 }}
      >
        {shape}
      </motion.g>
    );
  }
  function draw(path: string, dashed = false) {
    const delay = Math.min(sequence++, 12) * 0.08;
    // Native dash patterns must remain independent from Motion's pathLength dash drawing.
    return (
      <motion.path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={dashed ? '7 6' : undefined}
        initial={reduced ? false : dashed ? { opacity: 0 } : { pathLength: 0 }}
        animate={dashed ? { opacity: 1 } : { pathLength: 1 }}
        transition={{
          duration: reduced ? 0 : 0.6,
          delay: reduced ? 0 : delay,
          ease: 'easeInOut',
        }}
      />
    );
  }
  function textLabel(id: string, fallback: string, x: number, y: number) {
    const text = step?.labels?.[id] ?? fallback;
    return (
      <foreignObject
        x={x - 65}
        y={y - 24}
        width={130}
        height={48}
        className="geometry-label"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={text}
            initial={reduced ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={
              reduced
                ? { duration: 0 }
                : { type: 'spring', bounce: 0.35, duration: 0.4 }
            }
          >
            <MathText text={text} />
          </motion.div>
        </AnimatePresence>
      </foreignObject>
    );
  }
  const description = `Геометрический чертёж. Точки: ${Object.keys(figure.points).join(', ')}. ${String(figure.segments?.length ?? 0)} отрезков, ${String(figure.angles?.length ?? 0)} углов, ${String(figure.circles?.length ?? 0)} окружностей.${figure.notToScale ? ' Чертёж не в масштабе.' : ''}`;
  const drawing = (
    <svg
      viewBox="0 0 460 350"
      role="img"
      aria-label={description}
      className="geometry-svg"
      data-reduced-motion={Boolean(reduced)}
    >
      <title>{description}</title>
      {(figure.polygons ?? []).map((p) => {
        const id = p.id ?? `poly-${p.pts.join('')}`;
        const pts = p.pts.flatMap((name) =>
          layout.points[name] ? [layout.points[name]] : [],
        );
        return element(
          id,
          <>
            <polygon
              points={pts.map((p) => p.join(',')).join(' ')}
              fill="var(--geo-fill)"
              stroke="none"
            />
            {step?.labels?.[id] &&
              textLabel(
                id,
                '',
                pts.reduce((sum, p) => sum + p[0], 0) / pts.length,
                pts.reduce((sum, p) => sum + p[1], 0) / pts.length,
              )}
          </>,
        );
      })}
      {(figure.circles ?? []).map((c) => {
        const id = c.id ?? `circle-${c.center}`;
        const p = layout.points[c.center];
        if (!p) return null;
        const r = c.r * layout.scale;
        return element(
          id,
          <>
            {draw(
              `M ${String(p[0] - r)} ${String(p[1])} a ${String(r)} ${String(r)} 0 1 0 ${String(r * 2)} 0 a ${String(r)} ${String(r)} 0 1 0 ${String(-r * 2)} 0`,
            )}
            {step?.labels?.[id] && textLabel(id, '', p[0], p[1] - r - 20)}
          </>,
          [`окружность ${c.center}`],
        );
      })}
      {(figure.segments ?? []).map((s) => {
        const id = s.id ?? `seg-${s.from}${s.to}`;
        const a = layout.points[s.from];
        const b = layout.points[s.to];
        if (!a || !b) return null;
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          length = Math.hypot(dx, dy) || 1;
        const x = (a[0] + b[0]) / 2,
          y = (a[1] + b[1]) / 2;
        return element(
          id,
          <>
            {draw(`M ${a.join(' ')} L ${b.join(' ')}`, s.dashed)}
            {Array.from({ length: s.ticks ?? 0 }, (_, i) => {
              const offset = (i - ((s.ticks ?? 1) - 1) / 2) * 6;
              const cx = x + (offset * dx) / length,
                cy = y + (offset * dy) / length;
              return (
                <path
                  key={i}
                  d={`M ${String(cx - (dy / length) * 6)} ${String(cy + (dx / length) * 6)} L ${String(cx + (dy / length) * 6)} ${String(cy - (dx / length) * 6)}`}
                  stroke="currentColor"
                  strokeLinecap="round"
                />
              );
            })}
            {(s.label || step?.labels?.[id]) &&
              textLabel(
                id,
                s.label ?? '',
                x - (dy / length) * 20,
                y + (dx / length) * 20,
              )}
          </>,
          [`${s.from}${s.to}`, `отрезок ${s.from}${s.to}`],
        );
      })}
      {(figure.angles ?? []).map((a) => {
        const id = a.id ?? `angle-${a.from}${a.at}${a.to}`;
        const p = layout.points[a.at],
          from = layout.points[a.from],
          to = layout.points[a.to];
        if (!p || !from || !to) return null;
        const start = Math.atan2(from[1] - p[1], from[0] - p[0]);
        let delta = Math.atan2(to[1] - p[1], to[0] - p[0]) - start;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        const r = Math.min(
          22,
          Math.hypot(from[0] - p[0], from[1] - p[1]) / 3,
          Math.hypot(to[0] - p[0], to[1] - p[1]) / 3,
        );
        const first: Pt = [
          p[0] + Math.cos(start) * r,
          p[1] + Math.sin(start) * r,
        ];
        const last: Pt = [
          p[0] + Math.cos(start + delta) * r,
          p[1] + Math.sin(start + delta) * r,
        ];
        const corner: Pt = [
          first[0] + last[0] - p[0],
          first[1] + last[1] - p[1],
        ];
        const path = a.right
          ? `M ${first.join(' ')} L ${corner.join(' ')} L ${last.join(' ')}`
          : `M ${first.join(' ')} A ${String(r)} ${String(r)} 0 0 ${String(delta > 0 ? 1 : 0)} ${last.join(' ')}`;
        return element(
          id,
          <>
            {draw(path)}
            {(a.label || step?.labels?.[id]) &&
              textLabel(
                id,
                a.label ?? '',
                p[0] + Math.cos(start + delta / 2) * 49,
                p[1] + Math.sin(start + delta / 2) * 49,
              )}
          </>,
          [`угол ${a.at}`, `угол ${a.from}${a.at}${a.to}`, `∠${a.at}`],
        );
      })}
      {Object.entries(layout.points).map(([id, p]) => {
        const dx = p[0] - layout.center[0],
          dy = p[1] - layout.center[1],
          length = Math.hypot(dx, dy) || 1;
        return element(
          id,
          <>
            <motion.circle
              cx={p[0]}
              cy={p[1]}
              r={4}
              fill="currentColor"
              initial={reduced ? false : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={
                reduced ? { duration: 0 } : { type: 'spring', bounce: 0.35 }
              }
            />
            {textLabel(
              id,
              id,
              p[0] + (length === 1 ? 18 : (dx / length) * 23),
              p[1] + (length === 1 ? -18 : (dy / length) * 23),
            )}
          </>,
        );
      })}
      {(figure.labels ?? []).map((label, i) => {
        const p = layout.points[label.at];
        return p ? (
          <g key={i}>
            {textLabel(
              `label-${label.at}`,
              label.text,
              p[0] + (label.dx ?? 0),
              p[1] + (label.dy ?? -35),
            )}
          </g>
        ) : null;
      })}
    </svg>
  );
  return (
    <div className="geometry-figure">
      {interactive ? (
        <button
          type="button"
          className="geometry-preview"
          onClick={() => {
            setOpen(true);
          }}
          aria-label="Открыть чертёж на весь экран"
        >
          {drawing}
        </button>
      ) : (
        drawing
      )}
      {figure.notToScale && (
        <p className="geometry-caption">Чертёж не в масштабе</p>
      )}
      {interactive && (
        <GeometryViewer open={open} onOpenChange={setOpen}>
          {drawing}
        </GeometryViewer>
      )}
    </div>
  );
}
