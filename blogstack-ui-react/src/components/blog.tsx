"use client";

import * as React from "react";
import { cn } from "../lib/cn.js";
import { labelsFor, localeAttributes } from "../lib/blog-locale.js";
import { BlogIndex, type BlogIndexProps } from "./blog-index.js";
import { BlogPost } from "./blog-post.js";

export interface BlogProps
  extends Omit<BlogIndexProps, "onOpenPost" | "postHref"> {
  commentsSlot?: React.ReactNode;
  newsletterSlot?: React.ReactNode;
  analytics?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  renderContent?: (html: string) => React.ReactNode;
}

/** Drop-in blog. Uses ?post=slug for shareable stories without router setup. */
export function Blog({
  header,
  footer,
  renderContent,
  className,
  commentsSlot,
  newsletterSlot,
  analytics = false,
  ...props
}: BlogProps) {
  const [route, setRoute] = React.useState<{
    ready: boolean;
    slug: string | null;
  }>({ ready: false, slug: null });
  const localeProps = {
    ...(props.locale ? { locale: props.locale } : {}),
    ...(props.dir ? { dir: props.dir } : {}),
    ...(props.labels ? { labels: props.labels } : {}),
  };
  const [pathname, setPathname] = React.useState("");
  const scope = `${props.apiUrl ?? "https://app.blogstax.dev"}/${props.projectSlug}`;
  React.useEffect(() => {
    const sync = () => {
      setRoute({
        ready: true,
        slug: new URLSearchParams(window.location.search).get("post"),
      });
      setPathname(window.location.pathname);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function navigate(slug: string | null) {
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("post", slug);
    else url.searchParams.delete("post");
    window.history.pushState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    setRoute({ ready: true, slug });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function href(slug: string | null) {
    const params = new URLSearchParams(
      typeof window === "undefined" ? "" : window.location.search,
    );
    if (slug) params.set("post", slug);
    else params.delete("post");
    return `${pathname}${params.size ? `?${params}` : ""}` || "./";
  }
  return (
    <div
      className={cn("min-h-[60dvh] bg-background text-foreground", className)}
      {...localeAttributes(localeProps)}
    >
      {header}
      {!route.ready ? (
        <p
          role="status"
          className="px-4 py-20 text-center text-muted-foreground"
        >
          {labelsFor(props.locale, props.labels).loadingBlog}
        </p>
      ) : route.slug ? (
        <BlogPost
          key={`${scope}/${route.slug}`}
          projectSlug={props.projectSlug}
          slug={route.slug}
          commentsSlot={commentsSlot}
          newsletterSlot={newsletterSlot}
          analytics={analytics}
          {...localeProps}
          {...(props.showAttribution !== undefined
            ? { showAttribution: props.showAttribution }
            : {})}
          {...(props.apiUrl ? { apiUrl: props.apiUrl } : {})}
          backHref={href(null)}
          onBack={() => navigate(null)}
          {...(renderContent ? { renderContent } : {})}
        />
      ) : (
        <BlogIndex
          key={scope}
          {...props}
          postHref={(post) => href(post.slug)}
          onOpenPost={(slug) => navigate(slug)}
        />
      )}
      {footer}
    </div>
  );
}
