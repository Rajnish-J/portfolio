/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // the old addresses of /builds
  async redirects() {
    return [
      { source: '/work', destination: '/builds', permanent: true },
      { source: '/builds/useapiguard', destination: '/builds', permanent: true },
      { source: '/projects/:slug', destination: '/builds/:slug', permanent: true },
    ]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
