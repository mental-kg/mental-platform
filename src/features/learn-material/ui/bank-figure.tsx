import {
  Circle,
  Coordinates,
  Line,
  Mafs,
  Plot,
  Point,
  Polygon,
  Polyline,
  Text,
  Vector,
} from 'mafs';
import type { BankFigure, BankFigureElement } from '@/entities/learning-path';
import 'mafs/core.css';

type Vec = [number, number];
const midpoint = (a: Vec, b: Vec): Vec => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

function Angle({
  angle,
  radius,
  color,
}: {
  angle: Extract<BankFigureElement, { type: 'angle' }>;
  radius: number;
  color: string;
}) {
  const [x, y] = angle.vertex;
  const start = Math.atan2(angle.start[1] - y, angle.start[0] - x);
  const end = Math.atan2(angle.end[1] - y, angle.end[0] - x);
  const stop = end > start ? end : end + 2 * Math.PI;
  const at = (t: number, r = radius): Vec => [
    x + r * Math.cos(t),
    y + r * Math.sin(t),
  ];
  const a = at(start, radius * 0.6);
  const b = at(stop, radius * 0.6);
  const [labelX, labelY] = at((start + stop) / 2, radius * 1.55);
  return (
    <>
      {angle.right ? (
        <Polyline
          points={[a, [a[0] + b[0] - x, a[1] + b[1] - y], b]}
          color={color}
        />
      ) : (
        <Plot.Parametric
          xy={(t) => at(t)}
          domain={[start, stop]}
          color={color}
        />
      )}
      {angle.label && (
        <Text x={labelX} y={labelY} color={color}>
          {angle.label}
        </Text>
      )}
    </>
  );
}

function Element({
  value,
  view,
}: {
  value: BankFigureElement;
  view: BankFigure['view'];
}) {
  const color =
    value.role === 'unknown' ? 'var(--selection-text)' : 'var(--foreground)';
  const opacity = value.role === 'aux' ? 0.4 : 1;
  const label = (
    text: string | null | undefined,
    [x, y]: Vec,
    attach: 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw' = 'n',
  ) =>
    text && (
      <Text x={x} y={y} attach={attach} size={15} color={color}>
        {text}
      </Text>
    );
  switch (value.type) {
    case 'point':
      return (
        <>
          <Point
            x={value.at[0]}
            y={value.at[1]}
            color={color}
            opacity={opacity}
          />
          {label(value.label, value.at, value.attach ?? 'ne')}
        </>
      );
    case 'segment':
      return (
        <>
          <Line.Segment
            point1={value.start}
            point2={value.end}
            color={color}
            opacity={opacity}
            style={value.dashed ? 'dashed' : 'solid'}
          />
          {label(value.label, midpoint(value.start, value.end))}
        </>
      );
    case 'line':
      return (
        <>
          <Line.ThroughPoints
            point1={value.through[0]}
            point2={value.through[1]}
            color={color}
            opacity={opacity}
            style={value.dashed ? 'dashed' : 'solid'}
          />
          {label(value.label, value.through[1])}
        </>
      );
    case 'vector':
      return (
        <>
          <Vector
            tail={value.start}
            tip={value.end}
            color={color}
            opacity={opacity}
          />
          {label(value.label, midpoint(value.start, value.end))}
        </>
      );
    case 'polygon':
      return (
        <Polygon
          points={value.points}
          color={color}
          strokeOpacity={opacity}
          fillOpacity={0.06}
          strokeStyle={value.dashed ? 'dashed' : 'solid'}
        />
      );
    case 'circle':
      return (
        <Circle
          center={value.center}
          radius={value.radius}
          color={color}
          strokeOpacity={opacity}
          fillOpacity={0}
          strokeStyle={value.dashed ? 'dashed' : 'solid'}
        />
      );
    case 'angle':
      return (
        <Angle
          angle={value}
          radius={0.08 * (view.x[1] - view.x[0])}
          color={color}
        />
      );
    case 'text':
      return label(value.text, value.at, value.attach ?? 'ne');
    case 'function': {
      const fn = value.fn;
      if (fn.kind === 'points')
        return (
          <>
            <Polyline
              points={fn.points}
              color={color}
              strokeOpacity={opacity}
            />
            {label(value.label, fn.points.at(-1) ?? [0, 0])}
          </>
        );
      const evaluate =
        fn.kind === 'linear'
          ? (x: number) => fn.k * x + fn.b
          : (x: number) => fn.a * x * x + fn.b * x + fn.c;
      const domain = value.domain ?? view.x;
      const middle = (domain[0] + domain[1]) / 2;
      return (
        <>
          <Plot.OfX
            y={evaluate}
            domain={domain}
            color={color}
            opacity={opacity}
          />
          {label(value.label, [middle, evaluate(middle)])}
        </>
      );
    }
  }
}

export default function LearnBankFigure({ figure }: { figure: BankFigure }) {
  return (
    <figure className="learn-bank-figure" aria-label="Рисунок к заданию">
      <Mafs
        viewBox={figure.view}
        height={240}
        pan={false}
        zoom={false}
        preserveAspectRatio="contain"
      >
        {figure.axes && <Coordinates.Cartesian />}
        {figure.elements.map((value, index) => (
          <Element key={index} value={value} view={figure.view} />
        ))}
      </Mafs>
    </figure>
  );
}
