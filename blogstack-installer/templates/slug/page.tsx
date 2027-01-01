import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  BlogStackApiError,
  articleJsonLd,
  publicationMetadata,
} from "@blogstack/sdk";
import { BlogPost } from "@blogstack/ui/components/blog-post";
import { Attribution } from "../_blogstax/attribution";
import { blog } from "../_blogstax/client";
import { apiUrl, blogPath, blogUrl, projectSlug } from "../_blogstax/config";

const getPost = cache(async (slug: string) => {
  // Render on request, so your site builds even if BlogStax is unreachable.
  await connection();
  try {
    return await blog.public.getPost(projectSlug, slug);
  } catch (error) {
    if (error instanceof BlogStackApiError && [404, 410].includes(error.status))
      notFound();
    throw error;
  }
});
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return publicationMetadata(post, blogUrl) as Metadata;
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const [post, info] = await Promise.all([
    getPost(slug),
    blog.public.info(projectSlug),
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: articleJsonLd(post, blogUrl) }}
      />
      <BlogPost
        projectSlug={projectSlug}
        apiUrl={apiUrl}
        slug={slug}
        initialPost={post}
        backHref={blogPath}
        showAttribution={false}
        analytics={info.analyticsEnabled}
      />
      <Attribution show={info.branding.showAttribution} />
    </>
  );
}
