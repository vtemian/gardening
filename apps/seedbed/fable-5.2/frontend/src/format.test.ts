import { formatDuration, formatUptime } from "./format";

test("should floor uptime to two decimals when formatting it", () => {
  expect(formatUptime(null)).toBe("–");
  expect(formatUptime(100)).toBe("100.00%");
  expect(formatUptime(75)).toBe("75.00%");
});

test("should never show 100% when uptime is just below it", () => {
  expect(formatUptime(99.999)).toBe("99.99%");
});

test("should pick the largest fitting units when formatting a duration", () => {
  const start = "2026-01-01T12:00:00Z";

  expect(formatDuration(start, "2026-01-01T12:00:10Z")).toBe("less than a minute");
  expect(formatDuration(start, "2026-01-01T12:07:00Z")).toBe("7 min");
  expect(formatDuration(start, "2026-01-01T14:05:00Z")).toBe("2 h 5 min");
  expect(formatDuration(start, "2026-01-03T15:00:00Z")).toBe("2 d 3 h");
  expect(formatDuration(start, null, new Date("2026-01-01T12:30:00Z"))).toBe("30 min");
});
