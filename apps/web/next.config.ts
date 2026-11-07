import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  // In a monorepo the standalone build must trace files from the repo root, or it misses shared packages.
  outputFileTracingRoot: path.join(import.meta.dirname, '../../'),
  poweredByHeader: false,
  images: { formats: ['image/avif', 'image/webp'] },
};

export default config;
