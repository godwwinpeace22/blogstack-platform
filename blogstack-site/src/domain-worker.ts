interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname === "www.blogstax.dev") {
      url.hostname = "blogstax.dev";
      return Response.redirect(url.href, 308);
    }
    return env.ASSETS.fetch(request);
  },
};
