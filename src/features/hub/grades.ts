/** Grade arithmetic for the simulator. Marks are out of 20; a blank mark is `undefined`. */
export interface Module { id: string; name: string; coef: number; td?: number; tp?: number; exam?: number }

export const PASS = 10;

const round = (n: number) => Math.round(n * 100) / 100;

/** Continuous assessment: the mean of the TD and TP marks that exist. */
export function continuous(m: Module): number | undefined {
  const marks = [m.td, m.tp].filter((x): x is number => x !== undefined);
  return marks.length ? marks.reduce((a, b) => a + b, 0) / marks.length : undefined;
}

/** `examWeight` is between 0 and 1. A module with no TD or TP counts the exam alone. */
export function moduleAverage(m: Module, examWeight: number): number | undefined {
  if (m.exam === undefined) return undefined;
  const cc = continuous(m);
  return round(cc === undefined ? m.exam : examWeight * m.exam + (1 - examWeight) * cc);
}

/** Exam mark needed to reach the pass mark. 0 = already secured, over 20 = not reachable this session. */
export function examNeeded(m: Module, examWeight: number): number {
  const cc = continuous(m);
  if (cc === undefined || examWeight >= 1) return PASS;
  if (examWeight <= 0) return cc >= PASS ? 0 : 21;
  return Math.max(0, Math.ceil(((PASS - (1 - examWeight) * cc) / examWeight) * 100 - 1e-9) / 100);
}

/** Weighted by coefficient, over the modules that already have an exam mark. */
export function overall(modules: Module[], examWeight: number): number | undefined {
  let sum = 0, coefs = 0;
  for (const m of modules) {
    const avg = moduleAverage(m, examWeight);
    if (avg === undefined || m.coef <= 0) continue;
    sum += avg * m.coef;
    coefs += m.coef;
  }
  return coefs ? round(sum / coefs) : undefined;
}
