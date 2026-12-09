import type { CharacterScene } from '../model/scenes';

const svgNamespace = 'http://www.w3.org/2000/svg';

// These scenes draw their characters directly, without the shared mascot group.
const alternateActors: Record<string, string> = {
  pi_u03: 'svg > g[transform]',
  pi_u07: '.piWrap > g[transform]',
  pi_u21: '.body',
  an_u03: 'g[transform]',
  an_u05: '.bk, .f1',
};

// Older browsers (TV, Opera on Android) do not know the CSS :has() selector,
// so "has a direct child" is checked in code instead.
const requiredChild: Record<string, string> = {
  pi_u03: 'head',
  an_u03: 'eye',
};

function hasDirectChild(actor: Element, className: string) {
  return Array.from(actor.children).some((child) =>
    child.classList.contains(className),
  );
}

function sourceScale(actor: Element) {
  const placement =
    actor.getAttribute('transform') ??
    actor.parentElement?.getAttribute('transform') ??
    '';
  const match = /scale\(\s*([\d.]+)/.exec(placement);
  return match ? Number(match[1]) : 1;
}

export function pathSceneSvg(scene: CharacterScene) {
  try {
    return buildPathSceneSvg(scene);
  } catch {
    // A decorative scene must never take the whole page down.
    return scene.svg;
  }
}

function buildPathSceneSvg(scene: CharacterScene) {
  const document = new DOMParser().parseFromString(
    `<svg xmlns="${svgNamespace}">${scene.svg}</svg>`,
    'image/svg+xml',
  );
  const root = document.documentElement;
  const target = scene.subject === 'analogies' ? 1.65 : 1.85;
  const selector = alternateActors[scene.key] ?? '.pi, .yo, .kitep, .ana, .log';
  const needed = requiredChild[scene.key];
  for (const actor of Array.from(root.querySelectorAll(selector))) {
    if (needed && !hasDirectChild(actor, needed)) continue;
    const source = sourceScale(actor);
    // Keep small travelling figures slightly smaller than the main cast.
    const scale = (target * Math.max(0.9, Math.min(1, source))) / source;
    const group = document.createElementNS(svgNamespace, 'g');
    if (scene.key === 'pi_u03' || scene.key === 'an_u03') {
      // Anchor the cook at his feet and the two halves at their shared seam.
      const base = scene.key === 'pi_u03' ? 66 : 26;
      group.setAttribute(
        'transform',
        `translate(0 ${String(base)}) scale(${String(scale)}) translate(0 ${String(-base)})`,
      );
    } else {
      group.setAttribute('class', 'cs-path-actor');
      group.style.setProperty('--cs-actor-scale', String(scale));
    }
    group.append(...actor.childNodes);
    actor.append(group);
  }

  if (scene.key === 'pi_u03') {
    // The cutter still needs to reach the pizza from the enlarged shoulder.
    const arm = root.querySelector('.arm');
    if (arm) {
      const reach = document.createElementNS(svgNamespace, 'g');
      reach.setAttribute(
        'transform',
        'translate(34 6) rotate(40) scale(.45) translate(-34 -6)',
      );
      reach.append(...arm.childNodes);
      arm.append(reach);
    }
  }

  if (scene.key === 'pi_u01') {
    // Keep the juggling arc and falling digits above the enlarged head.
    for (const digits of root.querySelectorAll('.orbs, .fall')) {
      const lift = document.createElementNS(svgNamespace, 'g');
      lift.setAttribute('transform', 'translate(0 -52)');
      digits.replaceWith(lift);
      lift.append(digits);
    }
  }

  return root.innerHTML;
}
