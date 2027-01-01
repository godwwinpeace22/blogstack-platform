import type { Route } from "./+types/blog-post";
import { getPost } from "../blog.server";
import "../blog.css";

export const loader = ({ params }: Route.LoaderArgs) => getPost(params.slug);

export const headers = () => ({
  "Cache-Control": "public, max-age=0, s-maxage=60",
});

export function meta({ loaderData: post }: Route.MetaArgs) {
  if (!post) return [{ title: "Article not found" }];
  const description = post.seoDescription || post.excerpt;
  return [
    { title: post.seoTitle || post.title },
    { name: "description", content: description },
    { property: "og:title", content: post.title },
    { property: "og:description", content: description },
    ...(post.coverImage
      ? [{ property: "og:image", content: post.coverImage }]
      : []),
    ...(post.canonicalUrl
      ? [{ tagName: "link", rel: "canonical", href: post.canonicalUrl }]
      : []),
    ...(post.noIndex ? [{ name: "robots", content: "noindex" }] : []),
  ];
}

export default function BlogPost({ loaderData: post }: Route.ComponentProps) {
  return (
    <div className="blog">
      <h1>{post.title}</h1>
      <p className="date">{post.author.name}</p>
      <div dangerouslySetInnerHTML={{ __html: post.renderedHtml }} />
    </div>
  );
}
