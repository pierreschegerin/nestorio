import type { MetadataRoute } from 'next'

import { siteUrl } from '@/config/site'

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
