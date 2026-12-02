import { nestConfig } from '@formula/config/eslint/nest';

export default [
  ...nestConfig,
  // CLI-скрипти навмисно друкують у stdout.
  { files: ['scripts/**'], rules: { 'no-console': 'off' } },
];
