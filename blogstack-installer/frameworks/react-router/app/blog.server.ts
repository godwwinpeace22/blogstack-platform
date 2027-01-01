const API = "https://app.blogstax.dev/public/your-blog";

export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: number;
  renderedHtml: string;
  coverImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  author: { name: string | null };
};

export async function load(path: string) {
  const response = await fetch(API + path);
  if (response.status === 404)
    throw new Response("Article not found", { status: 404 });
  if (!response.ok) throw new Error("BlogStax returned " + response.status);
  return response;
}

export async function listPosts(): Promise<Post[]> {
  return (await (await load("/posts?limit=100")).json()).data;
}

export async function getPost(slug: string): Promise<Post> {
  return (await load("/posts/" + encodeURIComponent(slug))).json();
}
