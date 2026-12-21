/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  poweredByHeader: false,
  typedRoutes: true,
  // Auto-memoizes components and hooks (babel-plugin-react-compiler). The tools
  // have no hand-written React.memo, so this is what stops a workspace-level
  // state change from re-rendering every card and row beneath it.
  reactCompiler: true,
  // /characters became the Characters hub and the directory moved to /characters/directory.
  // Links from before the move (bookmarks, the home page, shared profile links) carry the
  // directory's own query, so those go straight there; the query string passes through.
  // Card QR codes hold mapledoro.com/i#<data>, a short path to keep the QR small. The browser
  // carries the part after the # across the redirect itself; it never reaches the server.
  async redirects() {
    return [
      { source: "/characters", has: [{ type: "query", key: "character" }], destination: "/characters/directory", permanent: false },
      { source: "/characters", has: [{ type: "query", key: "action" }], destination: "/characters/directory", permanent: false },
      { source: "/i", destination: "/characters/view", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
        ],
      },
      // Files in public/ go out with max-age=0, so the browser asks again on every use. The logo
      // is on every page and the infographics are large; a day is short enough that a replaced
      // file still shows up promptly. Not the data files: those change with a patch and must
      // not be a day stale.
      {
        source: "/:dir(icons|infographics)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
  // Bare hostnames only (no protocol/port) -- Next.js compares these directly against
  // the Origin header's hostname, so "http://host:port" never actually matches anything.
  allowedDevOrigins: [
    "127.0.0.1",
    // Local-network hostname for testing the dev server from a phone/tablet on the same
    // Wi-Fi -- set DEV_LAN_ORIGIN in .env.local (gitignored) rather than hardcoding an
    // IP here, since it's specific to whoever's machine is running `next dev`.
    ...(process.env.DEV_LAN_ORIGIN ? [process.env.DEV_LAN_ORIGIN] : []),
  ],
  experimental: {
    agentUpgrade: false,
    // Use the Rust port instead of the Babel transform
    turbopackRustReactCompiler: true,
  },
  images: {
    minimumCacheTTL: 2678400,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "msavatar1.nexon.net",
      },
      {
        protocol: "https",
        hostname: "g.nexonstatic.com",
      },
      {
        protocol: "https",
        hostname: "haku.network",
      }
    ],
  },
};

export default nextConfig;
