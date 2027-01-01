import { Link } from "react-router";
import type { Route } from "./+types/blog";
import { listPosts } from "../blog.server";
import "../blog.css";

export async function loader() {
  const posts = await listPosts();
  // Send the browser only what the list shows.
  return posts.map(({ slug, title, excerpt, publishedAt }) => ({
    slug,
    title,
    excerpt,
    publishedAt,
  }));
}

export const headers = () => ({
  "Cache-Control": "public, max-age=0, s-maxage=60",
});

export const meta = () => [
  { title: "Blog" },
  { tagName: "link", rel: "canonical", href: "https://example.com/blog" },
];

// Dates arrive as Unix seconds.
const date = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });

export default function Blog({ loaderData }: Route.ComponentProps) {
  return (
    <div className="blog">
      <h1>Blog</h1>
      {loaderData.map((post) => (
        <article key={post.slug}>
          <h2>
            <Link to={"/blog/" + post.slug}>{post.title}</Link>
          </h2>
          <p className="date">{date(post.publishedAt)}</p>
          <p>{post.excerpt}</p>
        </article>
      ))}
    </div>
  );
}
