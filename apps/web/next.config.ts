import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // بسته‌ی مشترک قرارداد (@rt/contract) به‌صورت TypeScript خام مصرف می‌شود.
  transpilePackages: ['@rt/contract'],
  reactStrictMode: true,
};

export default nextConfig;
