import { describe, expect, it } from "vitest";
import type { Occurrence } from "./api";
import { formatHours, lastWeeks, totalHours, weekLoads, weekStart } from "./weekLoad";

const occurrence = (kind: Occurrence["kind"], start_at: string, end_at: string): Occurrence => ({
  commitment_id: 1,
  title: kind,
  kind,
  start_at,
  end_at,
});

describe("week load", () => {
  const now = new Date("2026-12-11T12:00:00"); // a Friday

  it("weeks start on Sunday and end with this week", () => {
    expect(weekStart(now)).toEqual(new Date("2026-12-06T00:00:00"));
    const weeks = lastWeeks(now, 8);
    expect(weeks).toHaveLength(8);
    expect(weeks[7]).toEqual(new Date("2026-12-06T00:00:00"));
    expect(weeks[0]).toEqual(new Date("2026-10-18T00:00:00"));
  });

  it("adds hours by part, counting an item to the day it starts", () => {
    const weeks = lastWeeks(now, 2);
    const loads = weekLoads(
      weeks,
      [
        occurrence("class", "2026-12-07T09:00:00", "2026-12-07T10:30:00"),
        occurrence("class", "2026-12-08T09:00:00", "2026-12-08T10:30:00"),
        occurrence("training", "2026-12-05T22:00:00", "2026-12-06T00:30:00"),
        occurrence("competition", "2026-12-10T14:00:00", "2026-12-10T16:00:00"),
        occurrence("exam", "2026-12-09T08:00:00", "2026-12-09T09:00:00"),
        occurrence("class", "2026-11-01T09:00:00", "2026-11-01T10:00:00"),
      ],
      [
        { completed_at: "2026-12-09T19:00:00", minutes: 20 },
        { completed_at: "2026-12-10T19:00:00", minutes: 25 },
      ],
    );
    expect(loads[0].hours).toEqual({ study: 0, class: 0, training: 2.5, games: 0, other: 0 });
    expect(loads[1].hours).toEqual({ study: 0.75, class: 3, training: 0, games: 2, other: 1 });
    expect(totalHours(loads[1])).toBe(6.75);
    expect(totalHours(loads[1], ["study", "games"])).toBe(2.75);
  });

  it("formats hours", () => {
    expect(formatHours(9)).toBe("9 h");
    expect(formatHours(0.75)).toBe("0.8 h");
    expect(formatHours(0)).toBe("0 h");
  });
});
