import { freeGaps, formatGap, hourLabel, monthRange, placeBlocks, spanOf, startOfWeek } from "./calendar";

describe("calendar helpers", () => {
  it("starts weeks on Sunday", () => {
    expect(startOfWeek(new Date(2026, 11, 9, 15)).getDate()).toBe(6);
    expect(startOfWeek(new Date(2026, 11, 6)).getDate()).toBe(6);
  });

  it("reads spans, and runs an overnight end to midnight", () => {
    expect(spanOf("2026-12-07T09:30:00", "2026-12-07T11:00:00")).toEqual({ start: 570, end: 660 });
    expect(spanOf("2026-12-07T22:00:00", "2026-12-08T01:00:00")).toEqual({ start: 1320, end: 1440 });
  });

  it("puts overlapping blocks side by side", () => {
    const placed = placeBlocks([
      { item: "a", start: 540, end: 660 },
      { item: "b", start: 600, end: 720 },
      { item: "c", start: 660, end: 690 },
      { item: "d", start: 800, end: 900 },
    ]);
    const by = Object.fromEntries(placed.map((block) => [block.item, [block.column, block.columns]]));
    expect(by).toEqual({ a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 1] });
    expect(placed.map((block) => block.cluster)).toEqual([0, 0, 0, 1]);
  });

  it("gives six blocks at the same time six columns", () => {
    const placed = placeBlocks([1, 2, 3, 4, 5, 6].map((item) => ({ item, start: 600, end: 660 })));
    expect(placed.map((block) => block.columns)).toEqual([6, 6, 6, 6, 6, 6]);
    expect(new Set(placed.map((block) => block.column)).size).toBe(6);
  });

  it("finds free gaps of 30 minutes or more", () => {
    const busy = [
      { start: 540, end: 630 },
      { start: 650, end: 720 },
      { start: 600, end: 700 },
    ];
    expect(freeGaps(busy, 480, 900)).toEqual([
      { start: 480, end: 540 },
      { start: 720, end: 900 },
    ]);
    expect(freeGaps([], 480, 500)).toEqual([]);
  });

  it("formats gaps and hours", () => {
    expect(formatGap(90)).toBe("1 h 30 free");
    expect(formatGap(120)).toBe("2 h free");
    expect(formatGap(45)).toBe("45 min free");
    expect([hourLabel(360), hourLabel(720), hourLabel(1380)]).toEqual(["6 AM", "12 PM", "11 PM"]);
  });

  it("covers a month in whole weeks", () => {
    const { from, days } = monthRange(new Date(2026, 11, 15));
    expect(from.getMonth()).toBe(10);
    expect(from.getDate()).toBe(29);
    expect(days).toBe(35);
  });
});
