/**
 * Direction, dates and interface text for blogs in any language.
 * Labels are plain strings, so a server component can pass them to a client one.
 */
export type BlogDirection = "ltr" | "rtl";

export interface BlogLabels {
  eyebrow: string;
  latest: string;
  /** Use {query} where the search text belongs. */
  resultsFor: string;
  search: string;
  searchPosts: string;
  searchPlaceholder: string;
  allPosts: string;
  filterByTag: string;
  tags: string;
  featured: string;
  more: string;
  loading: string;
  loadingBlog: string;
  loadingPosts: string;
  loadingArticle: string;
  noMatches: string;
  noMatchesHint: string;
  noPosts: string;
  noPostsHint: string;
  clearFilters: string;
  tryAgain: string;
  backToAll: string;
  aboutAuthor: string;
  anonymous: string;
  comments: string;
  newsletter: string;
  /** Use {count} where the number of minutes belongs. */
  minutesToRead: string;
  /** Replaces the error from the data source. Leave empty to show the original. */
  loadError: string;
}

export const defaultLabels: BlogLabels = {
  eyebrow: "Stories & perspectives",
  latest: "Latest stories",
  resultsFor: "Results for “{query}”",
  search: "Search",
  searchPosts: "Search posts",
  searchPlaceholder: "Search posts…",
  allPosts: "All posts",
  filterByTag: "Filter by tag",
  tags: "Tags",
  featured: "Featured story",
  more: "More stories",
  loading: "Loading…",
  loadingBlog: "Loading blog…",
  loadingPosts: "Loading posts",
  loadingArticle: "Loading article",
  noMatches: "No matching stories",
  noMatchesHint: "Try another search or explore all stories.",
  noPosts: "Your next story starts here",
  noPostsHint: "Published posts will appear here.",
  clearFilters: "Clear filters",
  tryAgain: "Try again",
  backToAll: "All stories",
  aboutAuthor: "About the author",
  anonymous: "Anonymous",
  comments: "Comments",
  newsletter: "Newsletter",
  minutesToRead: "{count} min read",
  loadError: "",
};

const arabic: BlogLabels = {
  eyebrow: "قصص ووجهات نظر",
  latest: "أحدث المقالات",
  resultsFor: "نتائج البحث عن «{query}»",
  search: "بحث",
  searchPosts: "البحث في المقالات",
  searchPlaceholder: "ابحث في المقالات…",
  allPosts: "كل المقالات",
  filterByTag: "تصفية حسب الوسم",
  tags: "الوسوم",
  featured: "مقال مميز",
  more: "المزيد من المقالات",
  loading: "جارٍ التحميل…",
  loadingBlog: "جارٍ تحميل المدونة…",
  loadingPosts: "جارٍ تحميل المقالات",
  loadingArticle: "جارٍ تحميل المقال",
  noMatches: "لا توجد مقالات مطابقة",
  noMatchesHint: "جرّب بحثًا آخر أو تصفّح كل المقالات.",
  noPosts: "لا توجد مقالات بعد",
  noPostsHint: "ستظهر المقالات المنشورة هنا.",
  clearFilters: "مسح عوامل التصفية",
  tryAgain: "حاول مرة أخرى",
  backToAll: "كل المقالات",
  aboutAuthor: "نبذة عن الكاتب",
  anonymous: "مجهول",
  comments: "التعليقات",
  newsletter: "النشرة البريدية",
  minutesToRead: "مدة القراءة: {count} د",
  loadError: "تعذّر تحميل المحتوى.",
};

const hebrew: BlogLabels = {
  eyebrow: "סיפורים ונקודות מבט",
  latest: "הפוסטים האחרונים",
  resultsFor: "תוצאות עבור ”{query}“",
  search: "חיפוש",
  searchPosts: "חיפוש בפוסטים",
  searchPlaceholder: "חיפוש בפוסטים…",
  allPosts: "כל הפוסטים",
  filterByTag: "סינון לפי תגית",
  tags: "תגיות",
  featured: "פוסט מומלץ",
  more: "פוסטים נוספים",
  loading: "בטעינה…",
  loadingBlog: "הבלוג נטען…",
  loadingPosts: "הפוסטים נטענים",
  loadingArticle: "הפוסט נטען",
  noMatches: "לא נמצאו פוסטים מתאימים",
  noMatchesHint: "אפשר לנסות חיפוש אחר או לעיין בכל הפוסטים.",
  noPosts: "אין עדיין פוסטים",
  noPostsHint: "פוסטים שיפורסמו יופיעו כאן.",
  clearFilters: "ניקוי הסינון",
  tryAgain: "ניסיון נוסף",
  backToAll: "כל הפוסטים",
  aboutAuthor: "על הכותב/ת",
  anonymous: "אנונימי",
  comments: "תגובות",
  newsletter: "ניוזלטר",
  minutesToRead: "זמן קריאה: {count} דק׳",
  loadError: "לא ניתן לטעון את התוכן.",
};

const translations: Record<string, BlogLabels> = {
  ar: arabic,
  he: hebrew,
  iw: hebrew,
};
const rtlLanguages = new Set(
  "ar arc ckb dv fa he iw ks nqo ps sd syr ug ur yi".split(" "),
);
const rtlScripts = new Set("adlm arab hebr nkoo syrc thaa".split(" "));

/** Right-to-left for Arabic, Hebrew, Persian, Urdu and others. A script wins: "ku-Arab", "ar-Latn". */
export function directionOf(locale: string): BlogDirection {
  const [language = "", ...rest] = locale.toLowerCase().split(/[-_]/);
  const script = rest.find((part) => /^[a-z]{4}$/.test(part));
  return (script ? rtlScripts.has(script) : rtlLanguages.has(language))
    ? "rtl"
    : "ltr";
}

export function labelsFor(
  locale?: string,
  overrides?: Partial<BlogLabels>,
): BlogLabels {
  const language = locale?.toLowerCase().split(/[-_]/)[0] ?? "";
  return { ...(translations[language] ?? defaultLabels), ...overrides };
}

export interface BlogLocaleProps {
  /** Language of the blog, such as "ar" or "he-IL". Sets direction, dates and built-in text. */
  locale?: string;
  /** Overrides the direction that comes from locale. */
  dir?: BlogDirection;
  /** Replaces any built-in text. */
  labels?: Partial<BlogLabels>;
}

/** Without a locale or dir, nothing is set and the page's own values are inherited. */
export function localeAttributes({ locale, dir }: BlogLocaleProps): {
  lang?: string;
  dir?: BlogDirection;
} {
  const direction = dir ?? (locale ? directionOf(locale) : undefined);
  return {
    ...(locale ? { lang: locale } : {}),
    ...(direction ? { dir: direction } : {}),
  };
}
