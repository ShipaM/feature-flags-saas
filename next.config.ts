import type { NextConfig } from "next";

const SECURITY_HEADERS = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  // The browser must not guess a different content type
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Nobody may put our pages in a frame (clickjacking). X-Frame-Options is for old browsers
  { key: "X-Frame-Options", value: "DENY" },
  // A deliberately small policy: it does not restrict scripts or styles
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // do not advertise the framework
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async rewrites() {
    return [{ source: "/v1/flags", destination: "/api/v1/flags" }];
  },
};

export default nextConfig;
