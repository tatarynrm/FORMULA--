import { nextConfig } from '@formula/config/eslint/next';

const config = [
  ...nextConfig,
  // Вивід shadcn/ui вендорений; лінтер тут мовчить.
  { ignores: ['src/components/ui/**'] },
];

export default config;
