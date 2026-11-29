import type { UserConfig } from '@commitlint/types';

/**
 * Conventional Commits configuration for this project.
 *
 * Required format:  type(scope): lowercase description in english
 *
 * Valid types: feat, fix, refactor, chore, docs, test, style, perf, ci, build, revert
 * Scope:       required — name the affected module (e.g. auth, students, layout)
 *
 * Examples (all correct):
 *   feat(auth): add role-based login flow
 *   fix(matriculas): prevent duplicate submit while request is in flight
 *   refactor(shared): extract HasRoleDirective from layout
 *   chore(deps): upgrade angular-eslint to v19
 *   docs(readme): add api configuration steps and flow walkthroughs
 *   test(auth): add integration spec for login happy path and 401 error
 */
const config: UserConfig = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Scope is required on every commit.
    'scope-empty': [2, 'never'],

    // Header must be lowercase (enforces English convention,
    // avoids mixed-language messages like "feat: Actualiza servicios").
    'header-case': [2, 'always', 'lower-case'],

    // Keep commit subjects concise and readable.
    'header-max-length': [2, 'always', 100],

    // Subject must not end with a period.
    'subject-full-stop': [2, 'never', '.'],

    // Subject must start with a lowercase letter.
    'subject-case': [2, 'always', 'lower-case'],

    // Body and footer lines may be longer for detailed descriptions.
    'body-max-line-length': [1, 'always', 120],
  },
};

export default config;
