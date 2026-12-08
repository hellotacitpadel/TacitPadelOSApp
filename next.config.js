/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      // Legacy /dashboard URLs → /admin-panel
      { source: "/dashboard", destination: "/admin-panel/dashboard", permanent: false },
      { source: "/dashboard/:path*", destination: "/admin-panel/:path*", permanent: false },
    ];
  },
};

module.exports = nextConfig;
