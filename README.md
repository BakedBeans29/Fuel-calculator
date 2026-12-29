# Cheapest fuel near me

A web page that finds the Western Australian fuel station that costs you least, counting the fuel burned getting there.

- `public/index.html` is the page.
- `public/_worker.js` fetches prices from FuelWatch when the page asks for them.
- `wrangler.jsonc` tells Cloudflare how to run both.

## Put it on Cloudflare

Connect this repository in **Workers & Pages**.

- **As a Worker:** name it `fuel-calculator`, leave the build command empty and keep the deploy command `npx wrangler deploy`.
- **As a Pages project:** no framework, no build command, and `public` as the output directory.

To check it, open `/prices?fuel=1&day=today` on the site. It should show a list of stations.

## Requests

Prices change once a day, so each device fetches a fuel once and keeps it until 6:05am or midnight, Perth time. Only `/prices` counts towards Cloudflare's daily limit. Loading the page is free.

## Data

Prices come from [FuelWatch](https://www.fuelwatch.wa.gov.au). FuelWatch allows this on condition that it is credited with a link, so keep the credit at the bottom of the page. This is not an official FuelWatch page.

Suburb locations come from [australianpostcodes](https://github.com/matthewproctor/australianpostcodes).

Trip routes come from the [FOSSGIS](https://routing.openstreetmap.de/about.html) route service using [OpenStreetMap](https://www.openstreetmap.org/copyright) data. Keep that credit too. It allows light use only (at most one request a second).
