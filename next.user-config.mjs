/**
 * User-editable Next.js config. This is the file referenced by the
 * v0-generated next.config.mjs. It must exist in the repo (it was previously
 * git-ignored, which broke the Vercel build with ERR_MODULE_NOT_FOUND).
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  // v0 projects build with lint/type errors non-blocking. Flip these to false
  // once the project is type-clean if you want CI to enforce them.
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
}

export default nextConfig
