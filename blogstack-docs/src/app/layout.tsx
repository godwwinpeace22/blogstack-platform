import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { RootProvider } from "fumadocs-ui/provider";
import "fumadocs-ui/style.css";
import "./brand.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://docs.blogstax.dev"),
  title: {
    template: "%s — BlogStax Docs",
    default: "BlogStax Documentation",
  },
  description:
    "Installable, customizable BlogStax components with optional API reference for advanced integrations.",
  icons: {
    icon: [
      {
        url: "/favicon.ico?v=blogstax-1",
        type: "image/x-icon",
        sizes: "16x16 32x32 48x48 64x64",
      },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      {
        url: "/favicon.svg?v=blogstax-1",
        type: "image/svg+xml",
        sizes: "any",
      },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = { themeColor: "#e8ff47" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <RootProvider search={{ options: { type: "static" } }}>
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
