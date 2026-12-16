/** @type {import('next').NextConfig} */
export default {
  serverExternalPackages: ['@electric-sql/pglite'],
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
      ],
    }];
  },
};
