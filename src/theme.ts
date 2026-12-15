import { tokens } from '@kvnann/gastroflow-ui-tokens';
import { StyleSheet } from 'react-native';

export const colors = tokens.color;
export const space = tokens.space;
export const radius = tokens.radius;
export const material = tokens.material;
export const page = tokens.page;
export const personColors = Object.values(tokens.person);
export const shadow = tokens.shadow;
export const font = tokens.font;

// The token font stack is a CSS family list; native platforms use their system font.
export const text = StyleSheet.create({
  title: {
    color: colors.text,
    fontSize: tokens.font.size.xl,
    fontWeight: '600',
  },
  body: {
    color: colors.text,
    fontSize: tokens.font.size.md,
    fontWeight: '400',
  },
  muted: {
    color: colors.textMuted,
    fontSize: tokens.font.size.sm,
    fontWeight: '400',
  },
  label: {
    color: colors.text,
    fontSize: tokens.font.size.sm,
    fontWeight: '500',
  },
  error: {
    color: colors.danger,
    fontSize: tokens.font.size.sm,
    fontWeight: '500',
  },
});

/** Minimum touch target recommended by both platform guidelines. */
export const minTouchSize = 48;
