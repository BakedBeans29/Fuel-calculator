// Passes FuelWatch's public price feed to the page. Everything else is served as normal files.
const FEED = 'https://www.fuelwatch.wa.gov.au/fuelwatch/fuelWatchRSS';
const FUELS = ['1', '2', '4', '5', '6', '10', '11'];
const DAYS = ['today', 'tomorrow'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/prices') return env.ASSETS.fetch(request);

    const fuel = url.searchParams.get('fuel'), day = url.searchParams.get('day') || 'today';
    if (!FUELS.includes(fuel) || !DAYS.includes(day)) return new Response('Unknown fuel or day', { status: 400 });
    try {
      // Cloudflare keeps a copy for 10 minutes, so FuelWatch isn't asked on every visit
      const r = await fetch(`${FEED}?Product=${fuel}&Day=${day}`, { cf: { cacheTtlByStatus: { '200-299': 600, '300-599': 0 }, cacheEverything: true } });
      if (!r.ok) throw new Error('FuelWatch answered ' + r.status);
      return new Response(r.body, { headers: { 'content-type': 'text/xml; charset=utf-8', 'cache-control': 'public, max-age=300' } });
    } catch (e) {
      return new Response('Could not reach FuelWatch', { status: 502, headers: { 'cache-control': 'no-store' } });
    }
  }
};
