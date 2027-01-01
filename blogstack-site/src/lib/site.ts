export const APP_URL =
  import.meta.env.PUBLIC_APP_URL ||
  "https://app.blogstax.dev";
export const DOCS_URL =
  import.meta.env.PUBLIC_DOCS_URL ||
  "https://docs.blogstax.dev";
export const DEMO_URL =
  import.meta.env.PUBLIC_DEMO_URL ||
  "https://demo.blogstax.dev/blog";
export const SUPPORT_EMAIL =
  import.meta.env.PUBLIC_SUPPORT_EMAIL || "hello@boldlaunchstudio.com";
export const ACCESS_URL = APP_URL + "/register";
export const ACCESS_LABEL = "Join the free beta";
// A GA4 measurement ID is public configuration, not a credential.
export const GOOGLE_ANALYTICS_ID = import.meta.env.PUBLIC_GOOGLE_ANALYTICS_ID || "";
export const INSTALLER_URL =
  "https://registry.blogstax.dev/downloads/blogstax-0.1.0.tgz";
export const STARTER_URL =
  "https://registry.blogstax.dev/downloads/blogstack-nextjs-0.2.0.tar.gz";
export const SOURCE_URL = "https://github.com/godwwinpeace22/blogstack-platform";
// Profiles appear only once a real address is configured.
export const SOCIAL_LINKS = [
  {
    label: "GitHub",
    href:
      import.meta.env.PUBLIC_GITHUB_URL ||
      SOURCE_URL,
  },
  {
    label: "X",
    href: import.meta.env.PUBLIC_X_URL || "",
  },
  {
    label: "LinkedIn",
    href:
      import.meta.env.PUBLIC_LINKEDIN_URL || "",
  },
].filter((link) => link.href);
