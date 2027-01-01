"use client";

import type { ComponentProps } from "react";
import { BlogIndex } from "@blogstack/ui/components/blog-index";
import { blogPath } from "./config";

/** Try layout="grid" or layout="list" for a different look. */
export function BlogListing(
  props: Omit<ComponentProps<typeof BlogIndex>, "postHref">,
) {
  return (
    <BlogIndex
      {...props}
      postHref={(post) => blogPath + "/" + encodeURIComponent(post.slug)}
    />
  );
}
