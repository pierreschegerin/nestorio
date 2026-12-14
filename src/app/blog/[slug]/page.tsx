import type { Metadata } from "next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { auditHref } from "@/config/site";
import { blogPosts, getBlogPostDetails } from "@/lib/blog-posts";
import type { BlogBlock } from "@/types/blog";

export const ensureStatic = "navigation";

export function generateStaticParams() {
  return blogPosts.map(({ slug }) => ({ slug }));
}

async function getPost({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const post = blogPosts.find((entry) => entry.slug === slug);
  if (!post) notFound();
  return post;
}

export async function generateMetadata(props: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = await getPost(props);
  const url = `/blog/${post.slug}`;

  return {
    title: post.seoTitle,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description: post.description,
      type: "article",
      url,
      publishedTime: post.publishedAt,
      siteName: "Nestorio",
      locale: "fr_FR",
    },
  };
}

function ArticleBlock({ block }: { block: BlogBlock }) {
  switch (block.kind) {
    case "list":
      return (
        <ol className="list-decimal space-y-2 ps-6 marker:font-semibold marker:text-brand">
          {block.items.map((item) => <li key={item} className="ps-1">{item}</li>)}
        </ol>
      );
    case "quote":
      return (
        <blockquote className="rounded-e-lg border-s-2 border-brand/55 bg-accent px-4 py-3 text-foreground sm:px-5">
          <p>« {block.text} »</p>
        </blockquote>
      );
    case "paragraph":
      return <p>{block.text}</p>;
  }
}

export default async function BlogArticle(props: PageProps<"/blog/[slug]">) {
  const post = await getPost(props);
  const { date, readTime } = getBlogPostDetails(post);

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-9 px-4 pb-14 pt-6 sm:px-6 sm:pb-20 sm:pt-10">
      <header className="grid gap-4">
        <Link href="/blog" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft className="size-4" aria-hidden="true" /> Tous les articles
        </Link>
        <p className="text-sm text-muted-foreground">
          <time dateTime={post.publishedAt}>{date}</time> · {readTime}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-pretty sm:text-5xl">{post.title}</h1>
        <p className="text-lg leading-relaxed text-muted-foreground">{post.intro}</p>
      </header>

      <nav aria-labelledby="sommaire" className="rounded-xl border border-border bg-card px-4 py-4 sm:px-5">
        <h2 id="sommaire" className="mb-1 font-semibold">Sommaire</h2>
        <ol className="list-decimal ps-5 text-sm text-brand">
          {post.sections.map(({ id, title }) => (
            <li key={id}><a href={`#${id}`} className="inline-flex min-h-9 items-center underline-offset-4 hover:underline">{title}</a></li>
          ))}
        </ol>
      </nav>

      {post.sections.map(({ id, title, blocks }) => (
        <section key={id} aria-labelledby={id} className="space-y-4">
          <h2 id={id} className="scroll-mt-24 text-2xl font-semibold tracking-tight">{title}</h2>
          <div className="space-y-4 leading-7 text-muted-foreground">
            {blocks.map((block, index) => <ArticleBlock key={index} block={block} />)}
          </div>
        </section>
      ))}

      <section aria-labelledby="sources-article" className="border-t border-border pt-5">
        <h2 id="sources-article" className="font-semibold">Sources Google</h2>
        <ul className="mt-1 flex flex-col gap-1">
          {post.sources.map(({ label, href }) => (
            <li key={href}>
              <a href={href} className="inline-flex min-h-9 items-center text-sm text-brand underline underline-offset-4">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <Card className="border border-brand/20 bg-accent">
        <CardHeader>
          <h2 className="text-xl font-semibold tracking-tight">Que vaut votre fiche Google aujourd’hui ?</h2>
          <p className="leading-relaxed text-muted-foreground">
            Découvrez son score sur 100 et comparez-la aux établissements proches. L’audit est gratuit et accessible sans inscription.
          </p>
        </CardHeader>
        <CardContent>
          <Link href={auditHref} className="rp-primary w-fit">
            Lancer l’audit gratuit <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </CardContent>
      </Card>
    </article>
  );
}
