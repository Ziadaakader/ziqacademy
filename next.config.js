/** @type {import('next').NextConfig} */
const security = [
  // Tells browsers to always use https for this site (for 2 years), even if someone types http://
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

module.exports = {
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: security }];
  },
};
