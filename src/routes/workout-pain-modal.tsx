import { Modal, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

export function WorkoutPainModal({ opened, onClose, message, busy = false, children }: {
  opened: boolean;
  onClose: () => void;
  message: string;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <Modal opened={opened} onClose={onClose} title="Мне больно"
      withCloseButton={!busy} closeOnEscape={!busy} closeOnClickOutside={false}
      closeButtonProps={{ 'aria-label': 'Закрыть' }}>
      <Stack gap="sm">
        <Text>{message}</Text>
        <Text size="sm">Если боль новая, сильная или её причина непонятна, обратись к врачу.</Text>
        {children}
      </Stack>
    </Modal>
  );
}
