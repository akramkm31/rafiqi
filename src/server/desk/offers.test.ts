import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentStoredOffers, publishStoredOffer, unpublishStoredOffer } from "./offers";

const form = { ticketId: "3f2b8c1a-9a4e-4a57-9b1f-2a6d5c4e8f10", category: "offer_transport", title: "Navette campus", description: "Navette du matin vers l'université.", city: "Oran", price: "", contact: "0550 12 34 56", checked: "on", agreed: "on" };
let dir: string;

beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), "rafiqi-")); vi.stubEnv("RAFIQI_DATA_DIR", dir); });
afterEach(async () => { vi.unstubAllEnvs(); await rm(dir, { recursive: true, force: true }); });

describe("offers kept in a file", () => {
  it("publishes, replaces the offer of the same request, and removes it", async () => {
    expect(await currentStoredOffers()).toEqual([]);
    await publishStoredOffer(form);
    await publishStoredOffer({ ...form, title: "Navette du soir" });
    const list = await currentStoredOffers();
    expect(list.map((o) => o.title)).toEqual(["Navette du soir"]);
    expect(list[0]).not.toHaveProperty("ticketId");
    await unpublishStoredOffer(form.ticketId);
    expect(await currentStoredOffers()).toEqual([]);
  });
  it("hides an offer once its check has expired", async () => {
    await publishStoredOffer(form, new Date("2026-01-01"));
    expect(await currentStoredOffers(new Date("2026-02-01"))).toHaveLength(1);
    expect(await currentStoredOffers(new Date("2026-05-01"))).toHaveLength(0);
  });
  it("refuses an offer that was not checked", async () => {
    await expect(publishStoredOffer({ ...form, checked: undefined })).rejects.toMatchObject({ code: "validation" });
  });
});
