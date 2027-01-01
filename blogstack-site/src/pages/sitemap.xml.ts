import {getCollection} from "astro:content";
import {COMPARISONS} from "../lib/comparisons";
export async function GET(){
 const posts=await getCollection("blog",({data})=>!data.draft);
 const paths=["/","/pricing","/features","/get-started","/cookies","/blog","/privacy","/terms","/refunds","/support","/compare",...COMPARISONS.map(c=>"/compare/"+c.slug),...posts.map(p=>"/blog/"+p.slug)];
 return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(path=>"<url><loc>https://blogstax.dev"+path.replaceAll("&","&amp;")+"</loc></url>").join("")+"</urlset>",{headers:{"Content-Type":"application/xml"}});
}
