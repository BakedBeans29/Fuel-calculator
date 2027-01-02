// Fetches FuelWatch's public price feed once a day, saves it, and serves that one copy to everyone.
const FEED = 'https://www.fuelwatch.wa.gov.au/fuelwatch/fuelWatchRSS';
const FUELS = ['1', '2', '4', '5', '6', '10', '11'];
const XML = { 'content-type': 'text/xml; charset=utf-8', 'cache-control': 'no-store' };

// The date in Perth, some days from now, such as 2027-01-02
const perth = (days = 0) => new Date(Date.now() + (8 + 24 * days) * 3600e3).toISOString().slice(0, 10);
const minutes = () => { const p = new Date(Date.now() + 8 * 3600e3); return p.getUTCHours() * 60 + p.getUTCMinutes(); };

// Asks FuelWatch for one fuel and saves it under the date the prices are for. Copies delete themselves after 4 days.
async function collect(env, fuel, day) {
  const r = await fetch(`${env.FEED || FEED}?Product=${fuel}&Day=${day}`, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error('FuelWatch answered ' + r.status);
  const xml = await r.text();
  if (!xml.includes('<channel>')) throw new Error('Not a price feed');
  const date = xml.match(/<date>(\d{4}-\d\d-\d\d)<\/date>/)?.[1];
  if (date && env.PRICES) {
    try { await env.PRICES.put(`${fuel}:${date}`, xml, { expirationTtl: 4 * 86400 }); } catch (e) { console.log('Could not save', fuel, e.message); }
  }
  return { xml, date };
}

export default {
  // Runs on the timer in wrangler.jsonc: one fuel a minute, for seven minutes.
  // Afternoon: get tomorrow's prices. Morning: get today's, but only for a fuel that was missed.
  async scheduled(event, env) {
    const t = new Date(event.scheduledTime), fuel = FUELS[t.getUTCMinutes() % 10], afternoon = t.getUTCHours() === 6;
    if (!fuel) return;
    const due = perth(afternoon ? 1 : 0);
    if ((await env.PRICES.list({ prefix: `${fuel}:${due}` })).keys.length) return;
    const got = await collect(env, fuel, afternoon ? 'tomorrow' : 'today');
    console.log(`Fuel ${fuel}: saved prices for ${got.date || 'no date'}`);
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/prices') return env.ASSETS.fetch(request);
    const fuel = url.searchParams.get('fuel'), day = url.searchParams.get('day') || 'today';
    if (!FUELS.includes(fuel) || !['today', 'tomorrow'].includes(day)) return new Response('Unknown fuel or day', { status: 400 });

    const saved = date => env.PRICES ? env.PRICES.get(`${fuel}:${date}`, 'stream').catch(() => null) : null;
    const copy = await saved(perth(day === 'today' ? 0 : 1));
    if (copy) return new Response(copy, { headers: XML });
    if (day === 'tomorrow' && minutes() < 870) return new Response('<rss><channel></channel></rss>', { headers: XML });

    // Not saved yet, so ask FuelWatch now and save it for the next person. After a failure, wait 2 minutes before asking again.
    const failed = new Request(`${url.origin}/failed?fuel=${fuel}&day=${day}`);
    if (!await caches.default.match(failed)) {
      try {
        return new Response((await collect(env, fuel, day)).xml, { headers: XML });
      } catch (e) {
        await caches.default.put(failed, new Response('1', { headers: { 'cache-control': 'public, max-age=120' } }));
      }
    }
    // FuelWatch is down: use the newest copy from the last two days. The page checks its date and labels it as old.
    if (day === 'today') for (const back of [-1, -2]) { const old = await saved(perth(back)); if (old) return new Response(old, { headers: XML }); }
    return new Response('Could not reach FuelWatch', { status: 502, headers: { 'cache-control': 'no-store' } });
  }
};
