export type BlogBlock =
  | { kind: "paragraph" | "quote"; text: string }
  | { kind: "list"; items: string[] };

export interface BlogSection {
  id: string;
  title: string;
  blocks: BlogBlock[];
}

export interface BlogPost {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  publishedAt: string;
  intro: string;
  sections: BlogSection[];
  sources: { label: string; href: string }[];
}
