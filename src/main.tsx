import '@mantine/core/styles.css';
import '@fontsource/cormorant-garamond/cyrillic-600.css';
import './app/globals.css';
import { MantineProvider } from '@mantine/core';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/app';
import { PwaUpdate } from './app/pwa-update';
import { theme } from './app/theme';

const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');

createRoot(root).render(
  <StrictMode>
    <MantineProvider theme={theme} forceColorScheme="light">
      <PwaUpdate />
      <App />
    </MantineProvider>
  </StrictMode>,
);
