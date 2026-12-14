import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { blogPosts, getBlogPostDetails } from "@/lib/blog-posts";

const title = "Blog Nestorio — Avis Google et restauration";
const description = "Des guides pour répondre aux avis Google, recueillir des retours sans filtrage et installer un QR Code d’avis dans votre restaurant.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: { title, description, url: "/blog", type: "website", locale: "fr_FR", siteName: "Nestorio" },
};

export default function BlogPage() {
  return (
    <>
      <header className="hero-band px-4 py-12 text-center sm:px-6 sm:py-18">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Le blog Nestorio</h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty leading-7 text-muted-foreground">
          Des guides pour répondre à vos avis Google et recueillir des retours utiles après chaque service.
        </p>
      </header>
      <ul className="mx-auto grid max-w-6xl gap-4 px-4 py-10 sm:px-6 sm:py-14 md:grid-cols-3">
        {blogPosts.map((post) => {
          const { date, readTime } = getBlogPostDetails(post);

          return (
            <li key={post.slug}>
              <Card className="relative h-full transition-shadow hover:ring-brand/40 focus-within:ring-2 focus-within:ring-ring">
                <CardHeader>
                  <p className="text-xs font-medium text-muted-foreground">
                    <time dateTime={post.publishedAt}>{date}</time> · {readTime}
                  </p>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight">
                    <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                      {post.title}
                    </Link>
                  </h2>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col items-start justify-between gap-5">
                  <p className="leading-relaxed text-muted-foreground">{post.description}</p>
                  <ArrowRight className="size-4 text-brand" aria-hidden="true" />
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}
