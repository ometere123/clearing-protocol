// Tests a build before it is deployed: pages come from the local server, and everything under /v1 still goes to the real site and API.
exports.use = (ctx, site, local) => ctx.route((u) => u.origin === new URL(site).origin && !u.pathname.startsWith("/v1"), async (route) => {
  const u = new URL(route.request().url()); try { const r = await route.fetch({ url: local + u.pathname + u.search, maxRedirects: 0 }); await route.fulfill({ response: r }); } catch { await route.abort().catch(() => {}); }
});
