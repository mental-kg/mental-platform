import { expect, it } from 'vitest';
import { learningPath } from '../../../../tests/fixtures/learning-path';
import { loadScenes, sceneSubjectSchema } from './scenes';

it('validates all 109 scene assets and covers the path fixture keys', async () => {
  const all = new Set<string>();
  for (const subject of sceneSubjectSchema.options) {
    const scenes = await loadScenes(subject);
    for (const [key, scene] of scenes) {
      expect(scene.subject).toBe(subject);
      expect(all.has(key)).toBe(false);
      all.add(key);
      expect(scene.svg).not.toMatch(
        /<(?:script|foreignObject|iframe|style)\b|\bon\w+\s*=/i,
      );
    }
    for (const section of learningPath(subject).sections) {
      expect(scenes.has(section.sectionTest.animationKey)).toBe(true);
      for (const unit of section.units)
        expect(scenes.has(unit.animationKey)).toBe(true);
    }
  }
  expect(all.size).toBe(109);
  expect(all.has('pi_cp3')).toBe(true);
});
