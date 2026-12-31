/**
 * The student's course files, on their device only (IndexedDB: they are too big for the other storage). Same rule as
 * lib/keep.ts, which empties this place: files stay here only with the "save" consent, and go when it is withdrawn, at
 * sign-out and when the data is erased. Without it they live in the page's memory.
 */
const NAME = "rafiqi-files", STORE = "files";
const here = () => typeof indexedDB !== "undefined";

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((done, fail) => {
    const open = indexedDB.open(NAME, 1);
    open.onupgradeneeded = () => { open.result.createObjectStore(STORE, { keyPath: "id" }); };
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const asked = work(tx.objectStore(STORE));
      // Closed each time, or erasing the whole place would wait for this page.
      tx.oncomplete = () => { db.close(); done(asked ? asked.result : undefined); };
      tx.onabort = tx.onerror = () => { db.close(); fail(tx.error); };
    };
  });
}

export const readFiles = async <T extends { id: string }>(): Promise<T[]> => (here() ? ((await run("readonly", (s) => s.getAll())) as T[] | undefined) ?? [] : []);
export const keepFiles = async (files: { id: string }[]) => { if (here()) await run("readwrite", (s) => { for (const f of files) s.put(f); }); };
export const dropFiles = async (ids: string[]) => { if (here() && ids.length) await run("readwrite", (s) => { for (const id of ids) s.delete(id); }); };
export const wipeFiles = () => { if (here()) try { indexedDB.deleteDatabase(NAME); } catch { /* storage blocked: nothing was kept */ } };
