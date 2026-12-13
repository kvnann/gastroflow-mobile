import createEslintConfig from '@kvnann/gastroflow-config/eslint';

export default [
  {
    ignores: [
      'eslint.config.mjs',
      'node_modules/**',
      'coverage/**',
      '.expo/**',
      'ios/**',
      'android/**',
      'dist/**',
      '.maestro/**',
    ],
  },
  ...createEslintConfig({ tsconfigRootDir: import.meta.dirname, reactNative: true }),
];
