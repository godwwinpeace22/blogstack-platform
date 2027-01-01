const API = "https://app.blogstax.dev/public/your-blog";
export const BLOG_URL = "https://example.com/blog";

export async function load(path) {
  const response = await fetch(API + path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("BlogStax returned " + response.status);
  return response;
}

export async function listPosts() {
  const response = await load("/posts?limit=100");
  return response ? (await response.json()).data : [];
}

export async function getPost(slug) {
  const response = await load("/posts/" + encodeURIComponent(slug));
  return response && response.json();
}

// Dates arrive as Unix seconds.
export const formatDate = (seconds) =>
  new Date(seconds * 1000).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });
