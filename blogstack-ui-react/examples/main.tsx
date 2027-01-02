import * as React from "react";
import { createRoot } from "react-dom/client";
import { Blog } from "../src/components/blog.js";
import { DirectionProvider } from "../src/components/direction.js";
import { directionOf } from "../src/lib/blog-locale.js";

const languages = {
  en: { name: "English", project: "demo", title: "Field notes.", description: "Thoughtful ideas on making things for the web. Design, engineering, and the details in between." },
  ar: { name: "العربية", project: "demo-ar", title: "ملاحظات ميدانية", description: "أفكار عن صنع الأشياء للويب: التصميم والبرمجة وما بينهما من تفاصيل." },
  he: { name: "עברית", project: "demo-he", title: "רשימות מהשטח", description: "מחשבות על יצירה לרשת: עיצוב, פיתוח והפרטים שביניהם." },
};
type Language = keyof typeof languages;

function Preview() {
  const [layout, setLayout] = React.useState<"editorial" | "grid" | "list">("editorial");
  const [language, setLanguage] = React.useState<Language>(() => {
    const requested = new URLSearchParams(window.location.search).get("lang") ?? "en";
    return requested in languages ? (requested as Language) : "en";
  });
  const { project, title, description } = languages[language];
  const dir = directionOf(language);
  React.useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);
  return <DirectionProvider dir={dir}><div className="flex flex-wrap items-center justify-between gap-4 bg-foreground px-6 py-3 text-sm text-background"><span>BlogStax · Complete blog preview · Sample content</span><div className="flex flex-wrap gap-4"><label className="flex items-center gap-3">Language<select aria-label="Language" value={language} onChange={event => setLanguage(event.target.value as Language)} className="rounded bg-background px-3 py-1 text-foreground">{Object.entries(languages).map(([code, { name }]) => <option key={code} value={code}>{name}</option>)}</select></label><label className="flex items-center gap-3">Layout<select aria-label="Layout" value={layout} onChange={event => setLayout(event.target.value as typeof layout)} className="rounded bg-background px-3 py-1 text-foreground"><option value="editorial">Editorial</option><option value="grid">Grid</option><option value="list">List</option></select></label></div></div><Blog key={language} projectSlug={project} apiUrl={window.location.origin} locale={language} title={title} description={description} layout={layout} pageSize={3} footer={<footer className="mx-auto flex max-w-6xl justify-between px-8 py-12 text-sm text-muted-foreground"><span>{title}</span><span dir="ltr">Made with BlogStax</span></footer>} /></DirectionProvider>;
}
createRoot(document.getElementById("root")!).render(<Preview />);
