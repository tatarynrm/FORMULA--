import path from 'node:path';

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Самодостатній серверний бандл для production Docker-образу.
  output: 'standalone',
  // У монорепо tracing має стартувати з кореня репозиторію, щоб скопіювались workspace-пакети.
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  poweredByHeader: false,
};

export default nextConfig;
