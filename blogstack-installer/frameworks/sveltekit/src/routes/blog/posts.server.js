const API = "https://app.blogstax.dev/public/your-blog";

export async function load(path) {
  const response = await fetch(API + path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("BlogStax returned " + response.status);
  return response;
}

export async function listPosts() {
  const response = await load("/posts?limit=100");
  const posts = response ? (await response.json()).data : [];
  // Send the browser only what the list shows.
  return posts.map(({ slug, title, excerpt, publishedAt }) => ({
    slug,
    title,
    excerpt,
    publishedAt,
  }));
}

export async function getPost(slug) {
  const response = await load("/posts/" + encodeURIComponent(slug));
  return response && response.json();
}
