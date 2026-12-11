import type { ReactNode } from "react";

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterSection {
  title: string;
  links: FooterLink[];
}

export interface FooterProps {
  className?: string;
}

export interface ContentSection {
  title: string;
  paragraphs: string[];
}

export interface ContentPageProps {
  title: string;
  intro: string;
  sections: ContentSection[];
  draft?: boolean;
  children?: ReactNode;
}
