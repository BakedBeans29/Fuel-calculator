// Passes FuelWatch's public price feed to the page. The page itself is served as a normal file.
const FEED = 'https://www.fuelwatch.wa.gov.au/fuelwatch/fuelWatchRSS';
const FUELS = ['1', '2', '4', '5', '6', '10', '11'];

// Seconds until prices can next change, Perth time: midnight (new date) or 6:05am (new prices)
function untilChange(day) {
  const p = new Date(Date.now() + 8 * 3600e3), s = p.getUTCHours() * 3600 + p.getUTCMinutes() * 60 + p.getUTCSeconds();
  return Math.max(60, (day === 'today' && s < 21900 ? 21900 : 86400) - s);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/prices') return env.ASSETS.fetch(request);

    const fuel = url.searchParams.get('fuel'), day = url.searchParams.get('day') || 'today';
    if (!FUELS.includes(fuel) || !['today', 'tomorrow'].includes(day)) return new Response('Unknown fuel or day', { status: 400 });

    // One shared copy, so FuelWatch isn't asked again for every visitor (Cloudflare skips this on workers.dev addresses)
    const cache = caches.default, key = new Request(`${url.origin}/prices?fuel=${fuel}&day=${day}`);
    const hit = await cache.match(key);
    if (hit) return hit;
    try {
      const r = await fetch(`${FEED}?Product=${fuel}&Day=${day}`);
      if (!r.ok) throw new Error('FuelWatch answered ' + r.status);
      const xml = await r.text(), good = xml.includes('<latitude>');
      const res = new Response(xml, { headers: { 'content-type': 'text/xml; charset=utf-8', 'cache-control': good ? `public, max-age=${untilChange(day)}` : 'no-store' } });
      if (good) ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch (e) {
      return new Response('Could not reach FuelWatch', { status: 502, headers: { 'cache-control': 'no-store' } });
    }
  }
};
