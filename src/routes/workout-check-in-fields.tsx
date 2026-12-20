import { NativeSelect, Stack } from '@mantine/core';
import type { WorkoutCheckIn } from '../domain/workout-check-in';

function CheckInSelect<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (value: T | undefined) => void;
}) {
  return (
    <NativeSelect label={label} size="md" value={value ?? ''} data={[{ value: '', label: 'Без ответа' }, ...options]}
      onChange={(event) => {
        const selected = event.currentTarget.value;
        onChange(options.find((option) => option.value === selected)?.value);
      }} />
  );
}

export function WorkoutCheckInFields({ answers, onChange }: {
  answers: WorkoutCheckIn;
  onChange: (answers: WorkoutCheckIn) => void;
}) {
  return (
    <Stack gap="sm">
      <CheckInSelect label="Самочувствие" value={answers.wellbeing}
        options={[
          { value: 'usual', label: 'Как обычно' },
          { value: 'easier', label: 'Хочется полегче' },
          { value: 'unwell', label: 'Мне нездоровится' },
        ]} onChange={(wellbeing) => onChange({ ...answers, wellbeing })} />
      <CheckInSelect label="Энергия" value={answers.energy}
        options={[
          { value: 'low', label: 'Мало' },
          { value: 'usual', label: 'Как обычно' },
          { value: 'high', label: 'Много' },
        ]} onChange={(energy) => onChange({ ...answers, energy })} />
      <CheckInSelect label="По настроению хочется…" value={answers.mood}
        options={[
          { value: 'calm', label: 'Спокойного ритма' },
          { value: 'neutral', label: 'Без предпочтений' },
          { value: 'variety', label: 'Разнообразия' },
        ]} onChange={(mood) => onChange({ ...answers, mood })} />
    </Stack>
  );
}
