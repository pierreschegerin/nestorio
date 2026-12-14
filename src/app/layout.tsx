import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "next-themes";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Footer } from "@/components/layout/Footer";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nestorio — Comprenez vos avis clients",
  description:
    "Rassemblez vos avis clients et repérez les tendances qui vous aideront à prendre les bonnes décisions.",
  verification: {
    google: "VoyjNUlJWLWqMKAUs0qIcasg_CG2fM7vSiZPkaWW-Zk",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased font-sans`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <NuqsAdapter>{children}</NuqsAdapter>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
