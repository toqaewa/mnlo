import * as v from 'valibot';
import { exerciseSchema, type Exercise } from './exercise.ts';

const catalogSchema = v.strictObject({
  version: v.pipe(v.string(), v.trim(), v.nonEmpty()),
  exercises: v.array(exerciseSchema),
});

export function validateCatalog(input: unknown) {
  const result = v.safeParse(catalogSchema, input);
  if (!result.success) {
    const details = result.issues.map((issue) => `${v.getDotPath(issue) ?? 'catalog'}: ${issue.message}`);
    throw new Error(`Ошибка каталога упражнений:\n${details.join('\n')}`);
  }

  const { exercises } = result.output;
  const ids = new Set(exercises.map(({ id }) => id));
  const slugs = new Set(exercises.map(({ slug }) => slug));
  if (ids.size !== exercises.length) throw new Error('В каталоге повторяются ID упражнений.');
  if (slugs.size !== exercises.length) throw new Error('В каталоге повторяются slug упражнений.');

  for (const exercise of exercises) {
    const { id, slug, image, imageAlt, imageReviewStatus, alternativeIds } = exercise;
    if (new Set(alternativeIds).size !== alternativeIds.length) {
      throw new Error(`${id}: повторяющиеся альтернативы.`);
    }
    for (const alternativeId of alternativeIds) {
      if (alternativeId === id || !ids.has(alternativeId)) {
        throw new Error(`${id}: недопустимая ссылка на альтернативу ${alternativeId}.`);
      }
    }
    const expectedImage = `exercises/${slug}.webp`;
    if ((image && image !== expectedImage) || (imageReviewStatus === 'approved' && (!image || !imageAlt.trim()))) {
      throw new Error(`${id}: проверьте путь изображения и текстовое описание.`);
    }
  }

  return result.output;
}

export type ExerciseCatalog = ReturnType<typeof validateCatalog>;

export function isApproved(exercise: Exercise) {
  return exercise.reviewStatus === 'approved' && exercise.imageReviewStatus === 'approved';
}

export function selectCatalog(catalog: ExerciseCatalog, includeDrafts: boolean): ExerciseCatalog {
  if (includeDrafts) return catalog;

  const approved = catalog.exercises.filter(isApproved);
  const approvedIds = new Set(approved.map(({ id }) => id));
  return {
    version: catalog.version,
    exercises: approved.map((exercise) => ({
      ...exercise,
      alternativeIds: exercise.alternativeIds.filter((id) => approvedIds.has(id)),
    })),
  };
}
