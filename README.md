# Cheapest fuel near me

A web page that finds the Western Australian fuel station that costs you least, counting the fuel burned getting there.

- `public/index.html` is the page.
- `public/_worker.js` fetches prices from FuelWatch when the page asks for them.
- `wrangler.jsonc` tells Cloudflare how to run both.

## Put it on Cloudflare

Connect this repository in **Workers & Pages**.

- **As a Worker:** name it `fuel-calculator`, leave the build command empty and keep the deploy command `npx wrangler deploy`.
- Use a Worker, not a Pages project. Pages can't run the daily timer.

To check it, open `/prices?fuel=1&day=today` on the site. It should show a list of stations.

## How prices are saved

The Worker collects each fuel once a day, just after 2:40pm Perth time when tomorrow's prices are out, and keeps them in Cloudflare KV storage (`PRICES`). Everyone gets that saved copy. At 6:10am it retries any fuel that was missed. If a price list still isn't saved, the first visitor triggers a fetch and it is saved for everyone else. Copies delete themselves after 4 days.

Each phone also keeps a fuel's prices for the day, so it only asks once. Loading the page is free; only `/prices` and the timer count towards Cloudflare's daily limit.

## Data

Prices come from [FuelWatch](https://www.fuelwatch.wa.gov.au). FuelWatch allows this on condition that it is credited with a link, so keep the credit at the bottom of the page. This is not an official FuelWatch page.

Suburb locations come from [australianpostcodes](https://github.com/matthewproctor/australianpostcodes).

Trip routes come from the [FOSSGIS](https://routing.openstreetmap.de/about.html) route service using [OpenStreetMap](https://www.openstreetmap.org/copyright) data. Keep that credit too. It allows light use only (at most one request a second).
