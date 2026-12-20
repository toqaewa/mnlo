import { Button, CloseButton, NativeSelect, PasswordInput, TextInput, createTheme, type MantineColorsTuple } from '@mantine/core';

const lavender: MantineColorsTuple = [
  '#f6f1fa', '#eee5f5', '#dfd1ec', '#ccb8de', '#b69dce',
  '#a48ac0', '#8974b5', '#765b9a', '#654987', '#533774',
];

export const theme = createTheme({
  colors: { lavender },
  primaryColor: 'lavender',
  primaryShade: 8,
  fontFamily: 'system-ui, -apple-system, sans-serif',
  headings: {
    fontFamily: '"Cormorant Garamond", Georgia, serif',
    fontWeight: '600',
  },
  defaultRadius: 'md',
  respectReducedMotion: true,
  components: {
    Button: Button.extend({ styles: { root: { minHeight: 44 } } }),
    CloseButton: CloseButton.extend({ styles: { root: { minWidth: 44, minHeight: 44 } } }),
    TextInput: TextInput.extend({ styles: { input: { minHeight: 44 } } }),
    PasswordInput: PasswordInput.extend({
      defaultProps: { rightSectionWidth: 44, visibilityToggleFocusable: true },
      styles: {
        input: { minHeight: 46 },
        innerInput: { minHeight: 44 },
        visibilityToggle: { minWidth: 44, minHeight: 44 },
      },
    }),
    NativeSelect: NativeSelect.extend({ styles: { input: { minHeight: 44 } } }),
  },
});
