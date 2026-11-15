import * as Dialog from '@radix-ui/react-dialog';
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import { Button } from './button';

const clamp = (value: number) => Math.min(5, Math.max(1, value));
function ZoomCanvas({ children }: { children: ReactNode }) {
  const surface = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  useEffect(() => {
    const node = surface.current;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      setView((v) => ({
        ...v,
        scale: clamp(v.scale * Math.exp(-event.deltaY * 0.002)),
      }));
    };
    node?.addEventListener('wheel', wheel, { passive: false });
    return () => node?.removeEventListener('wheel', wheel);
  }, []);
  function move(event: PointerEvent<HTMLDivElement>) {
    const before = [...pointers.current.values()];
    const old = pointers.current.get(event.pointerId);
    if (!old) return;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const after = [...pointers.current.values()];
    if (before.length === 2 && before[0] && before[1] && after[0] && after[1]) {
      const initial = Math.hypot(
        before[0].x - before[1].x,
        before[0].y - before[1].y,
      );
      const next = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
      if (initial > 0)
        setView((v) => ({ ...v, scale: clamp((v.scale * next) / initial) }));
    } else
      setView((v) => ({
        ...v,
        x: v.x + event.clientX - old.x,
        y: v.y + event.clientY - old.y,
      }));
  }
  return (
    <>
      <div className="geometry-zoom-controls">
        <Button
          variant="ghost"
          aria-label="Уменьшить чертёж"
          onClick={() => {
            setView((v) => ({ ...v, scale: clamp(v.scale / 1.25) }));
          }}
        >
          <Minus size={18} />
        </Button>
        <output aria-label="Масштаб">{Math.round(view.scale * 100)}%</output>
        <Button
          variant="ghost"
          aria-label="Увеличить чертёж"
          onClick={() => {
            setView((v) => ({ ...v, scale: clamp(v.scale * 1.25) }));
          }}
        >
          <Plus size={18} />
        </Button>
        <Button
          variant="ghost"
          aria-label="Сбросить масштаб"
          onClick={() => {
            setView({ scale: 1, x: 0, y: 0 });
          }}
        >
          <RotateCcw size={18} />
        </Button>
      </div>
      <div
        ref={surface}
        className="geometry-zoom-surface"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
        }}
        onPointerMove={move}
        onPointerUp={(event) => pointers.current.delete(event.pointerId)}
        onPointerCancel={(event) => pointers.current.delete(event.pointerId)}
        onLostPointerCapture={(event) =>
          pointers.current.delete(event.pointerId)
        }
      >
        <div
          className="geometry-zoom-content"
          style={{
            transform: `translate(${String(view.x)}px, ${String(view.y)}px) scale(${String(view.scale)})`,
          }}
        >
          {children}
        </div>
      </div>
    </>
  );
}
export function GeometryViewer({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  children: ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="geometry-viewer-overlay" />
        <Dialog.Content
          className="geometry-viewer"
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
        >
          <div className="geometry-viewer-heading">
            <Dialog.Title>Чертёж</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" aria-label="Закрыть чертёж">
                <X size={22} />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Увеличивайте кнопками, колёсиком или двумя пальцами. Перетаскивайте,
            чтобы переместить чертёж.
          </Dialog.Description>
          <ZoomCanvas>{children}</ZoomCanvas>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
