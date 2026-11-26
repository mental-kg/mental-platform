import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/shared/lib/classes';
import './scenes.css';
import { pathSceneSvg } from './path-scene-svg';
import {
  sceneOptions,
  sceneSubjectSchema,
  type CharacterScene,
} from '../model/scenes';

// The global reduced-motion rule removes keyframes, including coordinates of
// travelling characters. Freeze the authored scene at a still pose on the map.
function freezePathScene(sheet: CSSStyleSheet, key: string) {
  const still = Array.from(sheet.cssRules).flatMap((rule) => {
    if (!(rule instanceof CSSStyleRule) || !rule.style.animation) return [];
    const selector = rule.selectorText.replaceAll(
      `.${key}`,
      `.cs-scene--path.${key}`,
    );
    return `${selector} { animation: ${rule.style.animation} !important;
      animation-delay: calc(-0.35 * var(--t)) !important;
      animation-play-state: paused !important; }`;
  });
  if (still.length)
    sheet.insertRule(
      `@media (prefers-reduced-motion: reduce) { ${still.join(' ')} }`,
      sheet.cssRules.length,
    );
}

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
      if (style.node.sheet) freezePathScene(style.node.sheet, scene.key);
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
  onPath?: boolean;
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
  onPath = false,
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
    'cs-scene--path': onPath,
    locked,
    tap: tapping && !locked,
    paused: !visible || !foreground,
  });
  const markup = useMemo(
    () => ({ __html: onPath ? pathSceneSvg(scene) : scene.svg }),
    [onPath, scene],
  );
  // Only the checked-in scene assets provide SVG and CSS.
  const svg = (
    <svg
      aria-hidden="true"
      onClick={canTap ? reactToTap : undefined}
      viewBox={scene.viewBox}
      dangerouslySetInnerHTML={markup}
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
