export default defineEventHandler(async (event) => {
  setHeader(event, "content-type", "application/xml");
  return await $fetch<string>(
    "https://app.blogstax.dev/public/your-blog/sitemap.xml",
    { responseType: "text" },
  );
});
