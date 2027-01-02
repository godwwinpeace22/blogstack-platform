import { createServer } from "vite";
import { compile } from "tailwindcss";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tailwind = dirname(createRequire(import.meta.url).resolve("tailwindcss/package.json"));
const css = (await Promise.all(["theme", "preflight", "utilities"].map(name => readFile(resolve(tailwind, `${name}.css`), "utf8")))).join("\n") + await readFile(resolve(root, "src/theme.css"), "utf8") + (await readFile(resolve(root, "src/styles.css"), "utf8")).replace('@import "./theme.css";', "");
const files = (await readdir(resolve(root,"src/components"))).filter(name => name.endsWith(".tsx")).map(name => `src/components/${name}`);
const source = (await Promise.all([...files,"examples/main.tsx"].map(name => readFile(resolve(root,name),"utf8")))).join("\n");
const candidates = [...new Set(source.match(/[^\s"'`<>]+/g))];
await mkdir(resolve(root,"examples/public"),{recursive:true});
await writeFile(resolve(root,"examples/public/demo.css"),(await compile(css)).build(candidates));
const tags = [{id:"design",name:"Design",slug:"design"},{id:"engineering",name:"Engineering",slug:"engineering"}];
const titles = ["A little less interface. A little more intention.","Build for the person on the other side.","The quiet craft of a good API.","Why we give you the source.","Details that make a difference.","Making room for your next idea."];
const posts = titles.map((title,index) => ({id:String(index+1),slug:`story-${index+1}`,title,excerpt:["The best tools make space for the work. A few notes on removing the unnecessary, and keeping what matters.","Good defaults are a form of care. Start with something useful, then make it unmistakably yours.","Reliable software begins with clear promises. Here's how we think about the contracts between our systems."][index%3],publishedAt:1790467200-index*86400,readingMinutes:4,tags:[tags[index%2]],author:{id:"ada",name:"Ada Williams",bio:"Writing about the intersection of thoughtful design and useful software."},renderedHtml:`<p>Making something useful starts with understanding the people who will use it.</p><h2>Start with a complete experience</h2><p>A blog should be ready for your first story. Reading, browsing, and finding something worth your time should already work.</p><blockquote>Make the common path easy, and leave the door open for something different.</blockquote><p>Choose a layout, connect your content, and make it your own. When you need to change a detail, the source belongs to you.</p>`}));
const translated = {
  ar: {
    tags: [{id:"design",name:"التصميم",slug:"design"},{id:"engineering",name:"البرمجة",slug:"engineering"}],
    titles: ["واجهة أقل، ونية أوضح","نبني لمن يقف على الجانب الآخر","الحرفة الهادئة وراء واجهة برمجية جيدة","لماذا نمنحك الشيفرة المصدرية","تفاصيل تصنع الفرق","مساحة لفكرتك القادمة"],
    excerpt: "أفضل الأدوات تفسح المجال للعمل. ملاحظات عن حذف ما لا يلزم والإبقاء على ما يهم.",
    author: {id:"layla",name:"ليلى حداد",bio:"تكتب عن التصميم المدروس والبرمجيات المفيدة."},
    html: '<p>يبدأ صنع شيء مفيد بفهم الأشخاص الذين سيستخدمونه. نستخدم <code>BlogStax</code> مع Next.js في هذا المثال.</p><h2>ابدأ بتجربة كاملة</h2><p>يجب أن تكون المدونة جاهزة لمقالك الأول.</p><blockquote>اجعل الطريق المعتاد سهلًا، واترك الباب مفتوحًا لشيء مختلف.</blockquote><ul><li>القراءة</li><li>التصفح</li><li>البحث</li></ul><pre><code>npm run build -- --locale ar</code></pre>',
  },
  he: {
    tags: [{id:"design",name:"עיצוב",slug:"design"},{id:"engineering",name:"פיתוח",slug:"engineering"}],
    titles: ["פחות ממשק, יותר כוונה","בונים בשביל מי שבצד השני","המלאכה השקטה של API טוב","למה אנחנו נותנים לכם את הקוד","פרטים שעושים את ההבדל","מקום לרעיון הבא שלכם"],
    excerpt: "הכלים הטובים ביותר מפנים מקום לעבודה. כמה מחשבות על הסרת המיותר ושמירה על מה שחשוב.",
    author: {id:"noa",name:"נועה לוי",bio:"כותבת על עיצוב מוקפד ועל תוכנה שימושית."},
    html: '<p>יצירה של משהו שימושי מתחילה בהבנת האנשים שישתמשו בו. בדוגמה הזו משתמשים ב-<code>BlogStax</code> עם Next.js.</p><h2>מתחילים מחוויה שלמה</h2><p>בלוג צריך להיות מוכן לפוסט הראשון שלכם.</p><blockquote>הופכים את הדרך הרגילה לקלה, ומשאירים דלת פתוחה למשהו אחר.</blockquote><ul><li>קריאה</li><li>עיון</li><li>חיפוש</li></ul><pre><code>npm run build -- --locale he</code></pre>',
  },
};
const blogs = { demo: { tags, posts } };
for (const [language, text] of Object.entries(translated))
  blogs[`demo-${language}`] = { tags: text.tags, posts: posts.map((post, index) => ({ ...post, title: text.titles[index], excerpt: text.excerpt, author: text.author, tags: [text.tags[index % 2]], renderedHtml: text.html })) };
const server = await createServer({root:resolve(root,"examples"),configFile:false,server:{host:"127.0.0.1",port:4174,strictPort:true,fs:{allow:[root]}},plugins:[{name:"sample-content",configureServer(server){server.middlewares.use((req,res,next)=>{const url=new URL(req.url??"/","http://localhost");const blog=blogs[url.pathname.match(/^\/public\/([^/]+)\//)?.[1]];if(!blog)return next();res.setHeader("content-type","application/json");if(url.pathname.endsWith("/tags"))return res.end(JSON.stringify(blog.tags));if(url.pathname.endsWith("/posts")){const matching=blog.posts.filter(post=>(!url.searchParams.get("tag")||post.tags[0].slug===url.searchParams.get("tag"))&&post.title.toLowerCase().includes((url.searchParams.get("q")??"").toLowerCase()));const offset=Number(url.searchParams.get("cursor")??0),limit=Number(url.searchParams.get("limit")??3);return res.end(JSON.stringify({data:matching.slice(offset,offset+limit),total:matching.length,nextCursor:offset+limit<matching.length?String(offset+limit):null}));}const post=blog.posts.find(post=>url.pathname.endsWith(`/posts/${post.slug}`));if(!post)res.statusCode=404;res.end(JSON.stringify(post??{error:"Not found"}));});}}]});
await server.listen();
console.log("BlogStax preview: http://127.0.0.1:4174 (sample content)");
