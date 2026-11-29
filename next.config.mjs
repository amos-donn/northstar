/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // Required by the OpenNext adapter: the Worker is built from .next/standalone.
  output: "standalone",
};

export default nextConfig;
