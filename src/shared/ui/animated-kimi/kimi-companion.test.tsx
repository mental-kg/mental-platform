import { StrictMode } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { KimiCompanion, KimiSpeech } from './kimi-companion';

const observers = new Set<(visible: boolean) => void>();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      update: (visible: boolean) => void;
      constructor(callback: IntersectionObserverCallback) {
        this.update = (visible) => {
          callback(
            [{ isIntersecting: visible } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver,
          );
        };
        observers.add(this.update);
      }
      observe() {}
      disconnect() {
        observers.delete(this.update);
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  observers.clear();
});
function intersect(visible: boolean) {
  act(() => {
    observers.forEach((update) => {
      update(visible);
    });
  });
}
function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

it('plays a reaction only on screen and cancels it when hidden', () => {
  const { container } = render(
    <KimiCompanion reaction={{ id: 1, state: 'celebrate' }} />,
  );
  const mascot = () => container.querySelector('.kimi');
  expect(mascot()).toHaveAttribute('data-state', 'idle');
  intersect(true);
  expect(mascot()).toHaveAttribute('data-state', 'celebrate');
  intersect(false);
  expect(mascot()).toHaveAttribute('data-state', 'idle');
  intersect(true);
  expect(mascot()).toHaveAttribute('data-state', 'idle');
});

it('does not repeat a claimed greeting in StrictMode or on rerender', () => {
  const claim = vi.fn(() => true);
  const view = (
    <StrictMode>
      <KimiCompanion
        reaction={{ id: 'hello', state: 'hello' }}
        claimReaction={claim}
      />
    </StrictMode>
  );
  const { container, rerender } = render(view);
  intersect(true);
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'hello',
  );
  tick(2250);
  rerender(view);
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'idle',
  );
  expect(claim).toHaveBeenCalledTimes(1);
});

it('sleeps after a minute and wakes with keyboard activity', () => {
  const { container } = render(<KimiCompanion persistent />);
  intersect(true);
  tick(60_000);
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'sleep',
  );
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'idle',
  );
});

it('finishes prepared speech after 1.5 seconds and speaks on a new message', () => {
  const { container, rerender } = render(<KimiSpeech messageKey="first" />);
  intersect(true);
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'talking',
  );
  tick(1500);
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'idle',
  );
  rerender(<KimiSpeech messageKey="second" />);
  expect(container.querySelector('.kimi')).toHaveAttribute(
    'data-state',
    'talking',
  );
});
