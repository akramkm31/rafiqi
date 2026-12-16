import { describe, expect, it } from "vitest";
import { contactHref, publishOfferSchema } from "./schema";

const form = { ticketId: "3f2b8c1a-9a4e-4a57-9b1f-2a6d5c4e8f10", category: "offer_transport", title: "Navette campus", description: "Navette du matin vers l'université.", city: "Oran", price: "", contact: "0550 12 34 56", checked: "on", agreed: "on" };

describe("publishOfferSchema", () => {
  it("accepts a complete offer and drops an empty price", () => {
    expect(publishOfferSchema.parse(form).price).toBeUndefined();
  });
  it("refuses publication without the check or the provider's agreement", () => {
    expect(publishOfferSchema.safeParse({ ...form, checked: undefined }).success).toBe(false);
    expect(publishOfferSchema.safeParse({ ...form, agreed: undefined }).success).toBe(false);
  });
});

describe("contactHref", () => {
  it("links a phone number or an e-mail and nothing else", () => {
    expect(contactHref("0550 12 34 56")).toBe("tel:0550123456");
    expect(contactHref("a@b.dz")).toBe("mailto:a@b.dz");
    expect(contactHref("javascript:alert(1)")).toBeUndefined();
  });
});
