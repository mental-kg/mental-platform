import { StrictMode } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MikiCompanion, MikiSpeech } from './miki-companion';

const observers = new Set<(visible: boolean) => void>();
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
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
    <MikiCompanion reaction={{ id: 1, state: 'celebrate' }} />,
  );
  const mascot = () => container.querySelector('.miki');
  expect(mascot()).toHaveAttribute('data-state', 'idle');
  intersect(true);
  tick(20);
  expect(mascot()).toHaveAttribute('data-state', 'celebrate');
  intersect(false);
  expect(mascot()).toHaveAttribute('data-state', 'idle');
  intersect(true);
  tick(20);
  expect(mascot()).toHaveAttribute('data-state', 'idle');
});

it('does not repeat a claimed greeting in StrictMode or on rerender', () => {
  const claim = vi.fn(() => true);
  const view = (
    <StrictMode>
      <MikiCompanion
        reaction={{ id: 'hello', state: 'hello' }}
        claimReaction={claim}
      />
    </StrictMode>
  );
  const { container, rerender } = render(view);
  intersect(true);
  tick(20);
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'hello',
  );
  tick(1600);
  rerender(view);
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'idle',
  );
  expect(claim).toHaveBeenCalledTimes(1);
});

it('sleeps after a minute and wakes with keyboard activity', () => {
  const { container } = render(<MikiCompanion persistent />);
  intersect(true);
  tick(20);
  tick(60_000);
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'sleep',
  );
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'idle',
  );
});

it('finishes prepared speech after 1.5 seconds and speaks on a new message', () => {
  const { container, rerender } = render(<MikiSpeech messageKey="first" />);
  intersect(true);
  tick(20);
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'talking',
  );
  tick(1500);
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'idle',
  );
  rerender(<MikiSpeech messageKey="second" />);
  expect(container.querySelector('.miki')).toHaveAttribute(
    'data-state',
    'talking',
  );
});
