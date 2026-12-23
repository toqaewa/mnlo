import type { ReactNode } from 'react';
import { Paper, Stack } from '@mantine/core';
import styles from './layout.module.css';

export function StandaloneScreen({ children }: { children: ReactNode }) {
  return (
    <main className={styles.standalone}>
      <Paper className={styles.card} radius={22}>
        <Stack gap="md">
          <span className={styles.brand} role="img" aria-label="Мило">MNLO</span>
          {children}
        </Stack>
      </Paper>
    </main>
  );
}
