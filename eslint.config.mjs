// @ts-check
// Configuración de ESLint (flat config) para Angular 19 con angular-eslint v19.
// Cubre tanto el código TypeScript como las plantillas (.html e inline).
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

export default tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...tseslint.configs.stylistic,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Selectores coherentes con el prefijo 'app' del proyecto.
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
      // El helper dinámico del perfil usa `any` para formas arbitrarias
      // del backend; se reporta como aviso sin romper la revisión.
      '@typescript-eslint/no-explicit-any': 'error',
      // Permite marcar parámetros/variables intencionalmente sin uso con `_`.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [
      ...angular.configs.templateRecommended,
      ...angular.configs.templateAccessibility,
    ],
    rules: {
      // El estilo de plantillas del proyecto usa <label> + reactive forms
      // y elementos clicables sin handlers de teclado. Se dejan como aviso
      // (no fallan la revisión) para adoptar lint sin reescribir todas las
      // vistas; el equipo puede corregirlas de forma gradual.
      '@angular-eslint/template/label-has-associated-control': 'error',
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/interactive-supports-focus': 'error',
    },
  }
);
