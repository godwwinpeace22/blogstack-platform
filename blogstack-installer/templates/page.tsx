import type { Metadata } from "next";
import { connection } from "next/server";
import { Attribution } from "./_blogstax/attribution";
import { blog } from "./_blogstax/client";
import { apiUrl, blogUrl, projectSlug } from "./_blogstax/config";
import { BlogListing } from "./_blogstax/listing";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const info = await blog.public.info(projectSlug);
  return {
    title: info.name,
    alternates: {
      canonical: blogUrl,
      types: { "application/rss+xml": blogUrl + "/feed.xml" },
    },
  };
}

export default async function BlogPage() {
  // Render on request, so your site builds even if BlogStax is unreachable.
  await connection();
  const [info, posts, tags] = await Promise.all([
    blog.public.info(projectSlug),
    blog.public.listPosts(projectSlug, { limit: 9 }),
    blog.public.listTags(projectSlug),
  ]);
  return (
    <>
      <BlogListing
        projectSlug={projectSlug}
        apiUrl={apiUrl}
        title={info.name}
        initialPosts={posts.data}
        initialTags={tags}
        initialNextCursor={posts.nextCursor}
        showAttribution={false}
      />
      <Attribution show={info.branding.showAttribution} />
    </>
  );
}
