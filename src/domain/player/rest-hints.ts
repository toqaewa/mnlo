import * as v from 'valibot';

const hints = [
  'Если хочется пить, можно сделать несколько глотков воды.',
  'Дыши ровно и дай дыханию успокоиться.',
  'Можно отдохнуть подольше. Переходи к следующему подходу в своём темпе.',
] as const;

const hintIntervalMs = 7 * 60 * 1000;

export const restHintsSchema = v.object({
  shown: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(hints.length)),
  lastShownAtMs: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  open: v.boolean(),
});

type RestHints = v.InferOutput<typeof restHintsSchema>;

export function nextRestHint(previous: RestHints | undefined, elapsedMs: number): RestHints | undefined {
  const shown = previous?.shown ?? 0;
  if (shown >= hints.length || elapsedMs - (previous?.lastShownAtMs ?? 0) < hintIntervalMs) return undefined;
  return { shown: shown + 1, lastShownAtMs: elapsedMs, open: true };
}

export function currentRestHint(state?: RestHints) {
  return state?.open ? hints[state.shown - 1] : undefined;
}
