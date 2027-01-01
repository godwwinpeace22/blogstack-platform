export const BLOG_API = "https://app.blogstax.dev/public/your-blog";
export const BLOG_URL = "https://example.com/blog";

// Dates arrive as Unix seconds.
export const formatBlogDate = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });
