import "server-only";
import { covers, FOOD_LIMIT, km, OTHER_LIMIT, toPlaces, type Box, type OsmElement, type Place, type PlacesResponse } from "./places";
import index from "./snapshot/index.json";

/** Places saved ahead of time for the university cities (see scripts/fetch-places.mjs). */
const loaded = new Map<string, Promise<Place[]>>();

function cityPlaces(id: string) {
  let job = loaded.get(id);
  if (!job) {
    job = import(`./snapshot/${id}.json`).then((m: { default: { elements: OsmElement[] } }) => toPlaces(m.default.elements));
    loaded.set(id, job);
  }
  return job;
}

/** The saved places of an area, or undefined when no saved city holds the whole area. */
export async function fromSnapshot(box: Box): Promise<Omit<PlacesResponse, "stale"> | undefined> {
  const city = index.find((c) => covers(c.box, box));
  if (!city) return undefined;

  const middle: [number, number] = [(box.s + box.n) / 2, (box.w + box.e) / 2];
  const inside = (await cityPlaces(city.id))
    .filter((p) => p.lat >= box.s && p.lat <= box.n && p.lon >= box.w && p.lon <= box.e)
    .sort((a, b) => km(middle, [a.lat, a.lon]) - km(middle, [b.lat, b.lon]));
  // Same limits as a live search, keeping the places nearest to the middle of the view.
  const food = inside.filter((p) => p.cat === "food"), other = inside.filter((p) => p.cat !== "food");
  return {
    places: [...food.slice(0, FOOD_LIMIT), ...other.slice(0, OTHER_LIMIT)],
    fetchedAt: city.fetchedAt,
    truncated: food.length > FOOD_LIMIT || other.length > OTHER_LIMIT,
  };
}
