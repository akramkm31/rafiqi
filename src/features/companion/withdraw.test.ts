import { afterEach, expect, it, vi } from "vitest";
import { readyToErase, withdrawPosts } from "./withdraw";

afterEach(() => vi.unstubAllGlobals());
const mine = JSON.stringify([{ id: "a", token: "t1" }, { id: "b", token: "t2" }]);

it("takes every post down; one that is already gone counts as done", async () => {
  const call = vi.fn().mockResolvedValueOnce(new Response("{}")).mockResolvedValueOnce(new Response("{}", { status: 404 }));
  vi.stubGlobal("fetch", call);
  expect(await withdrawPosts(mine)).toBe(true);
  expect(call.mock.calls.map(([, init]) => JSON.parse(init.body))).toEqual([{ op: "delete", id: "a", token: "t1" }, { op: "delete", id: "b", token: "t2" }]);
});

it("asks before erasing the only way to delete a post still online", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  const confirm = vi.fn().mockReturnValue(false);
  vi.stubGlobal("window", { confirm });
  expect(await readyToErase("fr", mine)).toBe(false);
  expect(confirm).toHaveBeenCalledOnce();
  expect(await readyToErase("fr", null)).toBe(true);
  expect(confirm).toHaveBeenCalledOnce();
});
