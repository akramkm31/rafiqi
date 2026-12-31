import { expect, it } from "vitest";
import { cut, hasPart, merged, minutesIn, momentError, togglePart, weekRanges, withDay, type Range } from "./freetime";

it("adds and takes out a part of the day, whatever is around it", () => {
  let day: Range[] = [[7 * 60, 9 * 60]];
  day = togglePart(day, "morning");
  expect(day).toEqual([[420, 720]]);
  expect(hasPart(day, "morning")).toBe(true);
  expect(togglePart(day, "morning")).toEqual([[420, 480]]);
  expect(cut([[480, 720]], [540, 600])).toEqual([[480, 540], [600, 720]]);
});

it("counts an hour once when two moments overlap", () => {
  expect(merged([[660, 780], [600, 720]])).toEqual([[600, 780]]);
  expect(minutesIn([[600, 720], [660, 780]])).toBe(180);
});

it("changes one day of the week and leaves the others", () => {
  const week = withDay([{ id: "x", day: 1, from: 600, to: 700 }], 2, [[1140, 1380]]);
  expect(weekRanges(week, 1)).toEqual([[600, 700]]);
  expect(weekRanges(withDay(week, 2, []), 2)).toEqual([]);
});

it("takes an evening until midnight, and says what is wrong otherwise", () => {
  expect(momentError([17 * 60, 24 * 60], 45)).toBeUndefined();
  // "12 pm" is noon: before 17:00, not a moment that is too short.
  expect(momentError([17 * 60, 12 * 60], 45)).toBe("end");
  expect(momentError([17 * 60, 17 * 60 + 30], 45)).toBe("short");
  expect(momentError([23 * 60, 24 * 60], 45)).toBe("night");
});
