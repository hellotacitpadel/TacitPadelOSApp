/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      // Legacy /dashboard URLs → /admin-panel
      { source: "/dashboard", destination: "/admin-panel/dashboard", permanent: false },
      { source: "/dashboard/:path*", destination: "/admin-panel/:path*", permanent: false },
      // Legacy auth URLs → /admin-panel
      { source: "/login", destination: "/admin-panel/login", permanent: false },
      { source: "/signup", destination: "/admin-panel/signup", permanent: false },
    ];
  },
};

module.exports = nextConfig;
