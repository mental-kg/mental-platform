import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/shared/lib/classes';
import './scenes.css';
import {
  sceneOptions,
  sceneSubjectSchema,
  type CharacterScene,
} from '../model/scenes';

const styles = new Map<string, { node: HTMLStyleElement; users: number }>();

function useSceneStyle(scene: CharacterScene) {
  useEffect(() => {
    const existing = styles.get(scene.key);
    const style = existing ?? {
      node: document.createElement('style'),
      users: 0,
    };
    if (!existing) {
      style.node.textContent = scene.css;
      style.node.dataset.scene = scene.key;
      document.head.append(style.node);
      styles.set(scene.key, style);
    }
    style.users++;
    return () => {
      style.users--;
      if (style.users === 0) {
        style.node.remove();
        styles.delete(scene.key);
      }
    };
  }, [scene]);
}

interface Props {
  sceneKey: string;
  subject: string;
  locked?: boolean;
  interactive?: boolean;
  className?: string;
}

export function CharacterSceneView({ subject, ...props }: Props) {
  const parsed = sceneSubjectSchema.safeParse(subject);
  return parsed.success ? (
    <LoadedScene {...props} subject={parsed.data} />
  ) : null;
}

function LoadedScene({
  sceneKey,
  subject,
  ...props
}: Props & {
  subject: (typeof sceneSubjectSchema.options)[number];
}) {
  const query = useQuery(sceneOptions(subject));
  const scene = query.data?.get(sceneKey);
  return scene ? <Scene key={scene.key} {...props} scene={scene} /> : null;
}

function Scene({
  scene,
  locked = false,
  interactive = true,
  className,
}: Omit<Props, 'sceneKey' | 'subject'> & { scene: CharacterScene }) {
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(undefined);
  const [visible, setVisible] = useState(
    typeof IntersectionObserver === 'undefined',
  );
  const [foreground, setForeground] = useState(() => !document.hidden);
  const [tapping, setTapping] = useState(false);
  useSceneStyle(scene);

  useEffect(() => {
    const element = root.current;
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            setVisible(Boolean(entry?.isIntersecting));
          })
        : undefined;
    if (element) observer?.observe(element);
    const onVisibility = () => {
      setForeground(!document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(timer.current);
    };
  }, []);

  function reactToTap() {
    if (
      tapping ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    setTapping(true);
    timer.current = window.setTimeout(() => {
      setTapping(false);
    }, scene.tapMs);
  }

  const name = `${scene.name}. ${scene.loop}`;
  const canTap = interactive && !locked;
  const classes = cn('cs-scene', scene.key, {
    locked,
    tap: tapping && !locked,
    paused: !visible || !foreground,
  });
  // Only the checked-in scene assets provide SVG and CSS.
  const svg = (
    <svg
      aria-hidden="true"
      viewBox={scene.viewBox}
      dangerouslySetInnerHTML={{ __html: scene.svg }}
    />
  );
  return (
    <div className={cn('character-scene', className)} ref={root}>
      <div
        className={classes}
        role={canTap ? undefined : 'img'}
        aria-label={canTap ? undefined : name}
      >
        {svg}
        {canTap && (
          <button
            type="button"
            className="cs-scene__trigger"
            aria-label={name}
            onClick={reactToTap}
          />
        )}
      </div>
    </div>
  );
}
