import { Text, Title } from '@mantine/core';
import type { Exercise } from '../domain/exercise';
import styles from './exercise-catalog.module.css';

export function ExerciseTechnique({ exercise }: { exercise: Exercise }) {
  return (
    <>
      <Title order={2}>Техника</Title>
      <ol className={styles.steps}>{exercise.instructions.map((step) => <li key={step}>{step}</li>)}</ol>
      <Title order={2}>Дыхание</Title>
      <Text>{exercise.breathing}</Text>
      <Title order={2}>Частые ошибки</Title>
      <ul className={styles.steps}>
        {exercise.commonMistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}
      </ul>
    </>
  );
}
