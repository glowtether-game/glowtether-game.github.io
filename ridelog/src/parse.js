// Uber "Download your data" trips_data.csv (Rider) -> trips, money spent by year and currency, cities, a drawing of the routes.
import { textOf, csvObjects, pick, parseDate, money, tally, byKey, byCount, expand, round2 } from '../vendor/util.js';

export function readTrips(text) {
  const { rows } = csvObjects(text, ['City', 'Request Time', 'request_timestamp_utc']);
  return rows.map((r) => {
    const status = pick(r, 'Trip or Order Status', 'status', 'trip_status');
    const req = parseDate(pick(r, 'Request Time', 'request_timestamp_utc', 'request_time').replace(/ \+0000 UTC$/, ' UTC'));
    return { req, begin: parseDate(pick(r, 'Begin Trip Time', 'begintrip_timestamp_utc').replace(/ \+0000 UTC$/, ' UTC')), end: parseDate(pick(r, 'Dropoff Time', 'dropoff_timestamp_utc').replace(/ \+0000 UTC$/, ' UTC')),
      city: pick(r, 'City', 'city_name'), product: pick(r, 'Product Type', 'product_type_name', 'vehicle_type'), status: status.toUpperCase(),
      from: pick(r, 'Begin Trip Address', 'begintrip_address'), to: pick(r, 'Dropoff Address', 'dropoff_address'),
      fromLL: [parseFloat(pick(r, 'Begin Trip Lng', 'begintrip_lng')), parseFloat(pick(r, 'Begin Trip Lat', 'begintrip_lat'))], toLL: [parseFloat(pick(r, 'Dropoff Lng', 'dropoff_lng')), parseFloat(pick(r, 'Dropoff Lat', 'dropoff_lat'))],
      miles: parseFloat(pick(r, 'Distance (miles)', 'distance_miles', 'trip_distance_miles')) || 0, fare: money(pick(r, 'Fare Amount', 'original_fare_local', 'fare_amount')), cur: pick(r, 'Fare Currency', 'currency_code', 'fare_currency') || '' };
  }).filter((t) => t.req && !isNaN(t.req));
}
export async function parse(list) {
  const files = await expand(list, (p) => /trips?_data.*\.csv$/i.test(p) || /rider.*trips.*\.csv$/i.test(p));
  const trips = []; for (const { file } of files) trips.push(...readTrips(await textOf(file)));
  if (!trips.length) return null;
  trips.sort((a, b) => b.req - a.req);
  const done = trips.filter((x) => x.status === 'COMPLETED');
  const curs = [...new Set(done.map((x) => x.cur).filter(Boolean))];
  const spend = curs.map((c) => [c, round2(done.filter((x) => x.cur === c).reduce((a, x) => a + x.fare, 0))]);
  const main = spend.sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  return { trips, done, spend, main,
    perYear: byKey(tally(done, (x) => String(x.req.getFullYear()))),
    spendYear: byKey(tally(done.filter((x) => x.cur === main), (x) => String(x.req.getFullYear()), (x) => x.fare)).map(([k, v]) => [k, round2(v)]),
    cities: byCount(tally(done, (x) => x.city)).slice(0, 12), products: byCount(tally(done, (x) => x.product)).slice(0, 10),
    miles: round2(done.reduce((a, x) => a + x.miles, 0)), cancelled: trips.filter((x) => /CANCEL/.test(x.status)).length };
}
