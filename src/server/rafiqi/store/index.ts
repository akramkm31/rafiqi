import "server-only";
import { mysqlStore } from "./mysql";
import type { Owner, RafiqiStore } from "./types";

export type * from "./types";

let forTests: RafiqiStore | undefined;
export const setStoreForTests = (store: RafiqiStore | undefined) => { forTests = store; };

/** Without a database there is no Rafiqi: never a fallback on files or memory, which several processes cannot share. */
export const hasStore = () => !!forTests || !!process.env.DATABASE_URL;
export const store = (): RafiqiStore => forTests ?? mysqlStore;

/** Throws when it could not be erased: the caller must not then say that it was. */
export const eraseRafiqi = async (owner: Owner) => { if (hasStore()) await store().eraseOwner(owner); };
export const erasePersonalisation = async (owner: Owner) => { if (hasStore()) await store().states.erase(owner); };
