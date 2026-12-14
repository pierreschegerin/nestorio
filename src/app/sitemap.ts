import type { MetadataRoute } from "next";

import { siteUrl } from "@/config/site";
import { blogPosts } from "@/lib/blog-posts";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl },
    { url: `${siteUrl}/blog` },
    ...blogPosts.map(({ slug, publishedAt }) => ({
      url: `${siteUrl}/blog/${slug}`,
      lastModified: publishedAt,
    })),
    { url: `${siteUrl}/mentions-legales` },
    { url: `${siteUrl}/cgu-cgv` },
    { url: `${siteUrl}/confidentialite` },
  ];
}
