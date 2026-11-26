import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { sceneLoaders } from '@/shared/character-scenes';

export const sceneSubjectSchema = z.enum([
  'math',
  'analogies',
  'grammar',
  'reading',
]);
export type SceneSubject = z.infer<typeof sceneSubjectSchema>;

const sceneSchema = z.object({
  key: z.string().regex(/^(pi|an|gr|rd)_(u\d{2}|cp\d)$/),
  subject: sceneSubjectSchema,
  character: z.enum(['pi', 'ana-log', 'yo', 'kitep']),
  unitTitle: z.string(),
  name: z.string(),
  color: z.object({
    name: z.string(),
    main: z.string(),
    shadow: z.string(),
    on: z.string(),
  }),
  durationSec: z.number().positive(),
  tapMs: z.number().int().positive(),
  viewBox: z.literal('0 0 320 230'),
  loop: z.string(),
  tap: z.string(),
  svg: z.string(),
  css: z.string(),
});

export type CharacterScene = z.infer<typeof sceneSchema>;

export async function loadScenes(subject: SceneSubject) {
  const { default: raw } = await sceneLoaders[subject]();
  const scenes = z.array(sceneSchema).parse(raw);
  return new Map(scenes.map((scene) => [scene.key, scene]));
}

export const sceneOptions = (subject: SceneSubject) =>
  queryOptions({
    queryKey: ['character-scenes', subject],
    queryFn: () => loadScenes(subject),
    staleTime: Infinity,
  });
