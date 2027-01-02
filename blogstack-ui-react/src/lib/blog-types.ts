/** Structural types: accept API/SDK data or your own data without a runtime SDK dependency. */
export interface BlogAuthor {
  id?: string;
  name: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
}
export interface BlogTag {
  id: string;
  name: string;
  slug: string;
  postCount?: number;
}
export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  publishedAt: number | null;
  renderedHtml?: string | null;
  excerpt?: string | null;
  coverImage?: string | null;
  author?: BlogAuthor | null;
  tags?: BlogTag[];
  readingMinutes?: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean;
  updatedAt?: number;
}

/** Prevent unsafe link protocols when rendering caller-provided content. */
export function safeHref(value: string): string {
  const normalized = value.trim();
  if (/^(https?:\/\/|\/(?!\/)|#|\.\.?\/)/i.test(normalized)) return normalized;
  return "#";
}

/** Latin digits keep server and browser output identical. Ask for others with "ar-u-nu-arab". */
export function formatPostDate(timestamp: number, locale = "en"): string {
  const format = (language: string) =>
    new Intl.DateTimeFormat(language, {
      // The medium style is numbers only in Arabic, so name the month.
      ...(/^en\b/i.test(language)
        ? { dateStyle: "medium" as const }
        : {
            day: "numeric" as const,
            month: "long" as const,
            year: "numeric" as const,
          }),
      timeZone: "UTC",
      ...(/-u-(.*-)?nu-/i.test(language) ? {} : { numberingSystem: "latn" }),
    }).format(new Date(timestamp * 1000));
  try {
    return format(locale);
  } catch {
    return format("en");
  }
}
