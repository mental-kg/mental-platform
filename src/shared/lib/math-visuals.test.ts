import { expect, it } from 'vitest';
import {
  accumulateFigureSteps,
  explanationSteps,
  figureSchema,
  graphSchema,
} from './math-visuals';
it('validates references and finite coordinates without changing legacy optional payloads', () => {
  expect(
    figureSchema.safeParse({
      points: { A: [0, 0] },
      segments: [{ from: 'A', to: 'B' }],
    }).success,
  ).toBe(false);
  expect(figureSchema.safeParse({ points: { A: [0, Infinity] } }).success).toBe(
    false,
  );
  expect(graphSchema.safeParse({ x: [1, -1], y: [0, 1] }).success).toBe(false);
  expect(
    graphSchema.safeParse({
      x: [-1, 1],
      y: [0, 1],
      points: [{ id: 'P', at: [0, 0], onFunction: 1 }],
    }).success,
  ).toBe(false);
});
it('accumulates changes and restores earlier state when returning to a step', () => {
  const figure = {
    points: { A: [0, 0] as [number, number], B: [1, 0] as [number, number] },
    segments: [{ from: 'A', to: 'B' }],
  };
  const steps = [
    { text: 'one', figure: { show: ['seg-AB'], highlight: ['seg-AB'] } },
    { text: 'two', figure: { dim: ['seg-AB'], labels: { 'seg-AB': '2' } } },
  ];
  expect(accumulateFigureSteps(figure, steps, -1).visible.has('seg-AB')).toBe(
    false,
  );
  expect(accumulateFigureSteps(figure, steps, 1).step).toEqual({
    highlight: [],
    dim: ['seg-AB'],
    labels: { 'seg-AB': '2' },
  });
  expect(accumulateFigureSteps(figure, steps, 0).step).toEqual({
    highlight: ['seg-AB'],
    dim: [],
    labels: {},
  });
});
it('splits legacy explanation lines but keeps multiline display TeX intact', () => {
  expect(explanationSteps('Один\nДва\n$$x=1\ny=2$$')).toEqual([
    { text: 'Один' },
    { text: 'Два' },
    { text: '$$x=1\ny=2$$' },
  ]);
});
