import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { selectYogaImages } from '../../config/yoga-images';
import { createYogaPlan, yogaCatalogIds } from '../domain/yoga';
import { transitionFrames, yogaIllustration } from './yoga-figure';

it('only ships reviewed yoga images and requires a reviewer', () => {
  const draft = { slug: 'yoga-tree', imageAlt: 'Дерево у стены', reviewStatus: 'draft' } as const;
  const approved = { ...draft, reviewStatus: 'approved', reviewer: 'Тренер' } as const;
  expect(selectYogaImages(false, [draft])).toEqual([]);
  expect(selectYogaImages(false, [approved])).toMatchObject([{ image: 'exercises/yoga-tree.webp', draft: false }]);
  expect(() => selectYogaImages(false, [{ ...approved, reviewer: ' ' }])).toThrow();
});

it.each([false, true])('matches poses, sides and transitions with useBlock=%s', (useBlock) => {
  const plan = createYogaPlan('test', useBlock);
  const images = selectYogaImages(true);
  const released = selectYogaImages(false);
  const sources = new Set<string>();
  for (const item of plan.items) {
    const pose = yogaIllustration(plan, item, images);
    if (item.yoga?.transition) {
      expect(pose).toBeUndefined();
      continue;
    }
    if (!pose) throw new Error(item.nameSnapshot);
    expect(pose.imageAlt.trim()).not.toBe('');
    expect(existsSync(pose.draft ? pose.image : 'public/' + pose.image)).toBe(true);
    const published = yogaIllustration(plan, item, released);
    if (yogaCatalogIds.some((id) => id === item.exerciseId)) {
      expect(published?.draft).toBe(false);
      const fallback = yogaIllustration(plan, item, []);
      expect(fallback?.image).toBe(`exercises/${item.exerciseId}.webp`);
      expect(published).toEqual(pose.draft ? fallback : pose);
      continue;
    }
    expect(published).toEqual(pose.draft ? undefined : pose);
    sources.add(pose.image);
    if (item.exerciseId === 'yoga-triangle') {
      expect(pose.image).toContain(useBlock ? 'yoga-triangle-block.' : 'yoga-triangle.');
    }
    if (item.exerciseId === 'yoga-tree') {
      expect(pose.mirror).toBe(item.nameSnapshot.includes('левой'));
    } else {
      expect(pose.mirror).toBe(item.nameSnapshot.includes('прав'));
    }
  }
  expect(sources.size).toBe(13);
});

it('uses barefoot yoga artwork for walking and each calf stretch, including saved plans', () => {
  const plan = createYogaPlan('test');
  const images = selectYogaImages(false);
  const [walk, right, left] = plan.items.filter((item) => yogaCatalogIds.some((id) => id === item.exerciseId))
    .map((item) => yogaIllustration(plan, { ...item, nameSnapshot: 'Сохранённый шаг' }, images));
  expect(walk?.image).toContain('yoga-tandem-walk.');
  expect(right?.image).toContain('yoga-calf-right.');
  expect(left?.image).toContain('yoga-calf-left.');
  expect(right?.mirror).toBe(false);
  expect(left?.mirror).toBe(false);
  const change = plan.items.find((item) => item.exerciseId === 'yoga-transition-calf-side')!;
  const frames = transitionFrames(plan, change, images);
  expect(frames[0]).toEqual(right);
  expect(frames[2]).toEqual(left);
});

it.each([false, true])('shows complete ordered transitions for both sides with useBlock=%s', (useBlock) => {
  const plan = createYogaPlan('test', useBlock);
  const images = selectYogaImages(false);
  const transitions = plan.items.filter((item) => item.yoga?.transition);
  const textOnly = [];
  for (const item of transitions) {
    const frames = transitionFrames(plan, item, images);
    if (!frames.length) textOnly.push(item.nameSnapshot);
    else expect(frames.length).toBeGreaterThanOrEqual(2);
    for (const entry of frames) {
      expect(entry.draft).toBe(false);
      expect(existsSync('public/' + entry.image)).toBe(true);
      expect(entry.imageAlt.trim()).not.toBe('');
    }
    expect(transitionFrames(plan, item, [])).toEqual([]);
  }
  expect(textOnly).toEqual(['Подготовь место', 'Освободи место для шага назад']);
  const sequences = (card: string) => transitions
    .filter(({ exerciseId }) => exerciseId === 'yoga-transition-' + card)
    .map((item) => transitionFrames(plan, item, images));
  for (const card of ['03', '06', '13', '15', '16']) {
    const pairs = sequences(card);
    for (let i = 0; i < pairs.length; i += 2) {
      expect(pairs[i + 1]).toEqual([...pairs[i]!].reverse());
    }
  }
  const triangles = sequences('16');
  expect(triangles[0]?.[1]?.image).toContain(useBlock ? 'triangle-block-ready.' : 'warrior-2-ready.');
  expect(sequences('06')[4]?.[1]?.image).toContain('warrior-2-ready.');
  if (useBlock) {
    const withoutReady = images.filter(({ slug }) => slug !== 'yoga-triangle-block-ready');
    for (const step of transitions.filter((item) => item.exerciseId === 'yoga-transition-16')) {
      expect(transitionFrames(plan, step, withoutReady)).toEqual([]);
    }
  }
  expect(triangles[0]?.[2]?.image).toContain(useBlock ? 'triangle-block.' : 'triangle.');
  expect(triangles[0]?.map(({ mirror }) => mirror)).toEqual([false, true, true]);
  expect(triangles[2]?.map(({ mirror }) => mirror)).toEqual([false, false, false]);
  expect(sequences('18')[0]?.map(({ image }) => image.split('/').pop())).toEqual([
    'yoga-shavasana.webp', 'yoga-knees-bent.webp', 'yoga-side-rest.webp', 'yoga-seated.webp',
  ]);
  const tree = transitions.find(({ exerciseId }) => exerciseId === 'yoga-transition-09')!;
  expect(transitionFrames(plan, tree, images.filter(({ slug }) => slug !== 'yoga-wall-side'))).toEqual([]);
});
