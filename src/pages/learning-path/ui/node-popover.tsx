import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { popoverPosition } from '../model/path-node-visual';

export function NodePopover({
  anchor,
  id,
  locked,
  closing,
  caption,
  title,
  onDismiss,
  children,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  id: string;
  locked: boolean;
  closing: boolean;
  caption: string;
  title: string;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const pop = panel.current,
      button = anchor.current,
      row = pop?.parentElement;
    if (!pop || !button || !row) return;
    function place() {
      if (!pop || !button || !row) return;
      const column = row.getBoundingClientRect(),
        face = button.getBoundingClientRect();
      const { left, arrow } = popoverPosition(
        column.left,
        column.width,
        document.documentElement.clientWidth,
        face.left + face.width / 2,
        pop.offsetWidth,
      );
      pop.style.left = String(left) + 'px';
      pop.style.setProperty('--arrow-x', String(arrow) + 'px');
    }
    place();
    const observe = new ResizeObserver(place);
    observe.observe(row);
    observe.observe(pop);
    window.addEventListener('resize', place);
    return () => {
      observe.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [anchor]);
  useEffect(() => {
    const pop = panel.current;
    if (!pop) return;
    const focusPrimary = () => {
      if (
        !pop.contains(document.activeElement) &&
        document.activeElement !== anchor.current &&
        document.activeElement !== document.body
      )
        return;
      const action = pop.querySelector<HTMLElement>(
        '.pn-pop__btn:not(:disabled)',
      );
      if (
        action &&
        (document.activeElement === pop ||
          document.activeElement === anchor.current ||
          document.activeElement === document.body)
      )
        action.focus({ preventScroll: true });
    };
    pop.focus({ preventScroll: true });
    focusPrimary();
    const observer = new MutationObserver(focusPrimary);
    observer.observe(pop, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled'],
    });
    const bounds = pop.getBoundingClientRect();
    if (bounds.bottom > window.innerHeight || bounds.top < 0)
      pop.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    return () => {
      observer.disconnect();
    };
  }, [anchor]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDismiss();
      }
    }
    function outside(event: PointerEvent) {
      if (
        event.target instanceof Element &&
        !event.target.closest('[data-learn-node] .pn-node, .pn-pop')
      )
        onDismiss();
    }
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
    };
  }, [onDismiss]);
  return (
    <div
      ref={panel}
      className={[
        'learn-node-card pn-pop',
        locked && 'is-locked',
        closing && 'is-closing',
      ]
        .filter(Boolean)
        .join(' ')}
      role="dialog"
      aria-modal="false"
      aria-labelledby={id + '-title'}
      id={id}
      tabIndex={-1}
    >
      <span className="pn-pop__label">{caption}</span>
      <h3 className="pn-pop__title" id={id + '-title'}>
        {title}
      </h3>
      {children}
      <i className="pn-pop__spark" aria-hidden="true" />
      <i className="pn-pop__spark" aria-hidden="true" />
    </div>
  );
}
