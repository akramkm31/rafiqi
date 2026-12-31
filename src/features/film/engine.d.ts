import type { App } from "./FilmPage";
export const css: string;
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** Draws one page of the design in the document it is given. */
export function run(app: App, document: unknown, location: unknown, localStorage: Store, sessionStorage: Store, setInterval: (fn: () => void, ms: number) => number): void;
