import { createLimiter } from "@/server/limit";

/**
 * What is checked before a request body is read. Counters are per server process, and the host may run several or
 * stop an idle one: they only soften a flood. The limits that protect something are on disk or in the database.
 * `admit` is a wide flood limit (a campus shares one address); each route keeps its own narrower limits.
 */
const requests = createLimiter(300, 5 * 60_000);
export const admit = (route: string, address: string) => requests.take(`${route}:${address}`);

/** At most `total` at once, `perAddress` of them from one address. Null when full, else the function that frees the place. */
export function createGate(total: number, perAddress: number) {
  const open = new Map<string, number>();
  let all = 0;
  return (address: string) => {
    const mine = open.get(address) ?? 0;
    if (all >= total || mine >= perAddress) return null;
    all++;
    open.set(address, mine + 1);
    return () => {
      all--;
      const left = open.get(address)! - 1;
      if (left) open.set(address, left);
      else open.delete(address);
    };
  };
}

/** A card photo is up to 6 MB in memory while it is read and then read by Claude. */
export const cardGate = createGate(4, 2);
