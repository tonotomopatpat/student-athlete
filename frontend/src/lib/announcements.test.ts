import { describe, expect, it } from "vitest";
import { freshest, type Announcement } from "./announcements";

const item = (id: number, created_at: string): Announcement => ({
  id,
  title: `Notice ${id}`,
  body: "",
  link: null,
  created_at,
  updated_at: created_at,
});

describe("freshest", () => {
  const now = new Date("2026-12-11T12:00:00");

  it("returns the newest one when it is less than a week old", () => {
    expect(freshest([item(2, "2026-12-10T09:00:00"), item(1, "2026-12-01T09:00:00")], now)?.id).toBe(2);
  });

  it("returns nothing when the newest is older than a week, or there are none", () => {
    expect(freshest([item(1, "2026-12-01T09:00:00")], now)).toBeUndefined();
    expect(freshest([], now)).toBeUndefined();
  });
});
