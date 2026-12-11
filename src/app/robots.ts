import type { MetadataRoute } from 'next'

const siteUrl = 'https://reviewpulse-topaz.vercel.app'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/mentions-legales', '/cgu-cgv', '/confidentialite'],
      disallow: ['/dashboard', '/api', '/auth'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
