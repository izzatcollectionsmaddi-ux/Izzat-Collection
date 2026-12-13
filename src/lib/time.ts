const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+5:30 (Asia/Kolkata, no DST)

/**
 * Returns YYYY-MM-DD in IST (Asia/Kolkata).
 */
export function getIstDateString(date: Date = new Date()): string {
  const istShifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = istShifted.getUTCFullYear();
  const month = String(istShifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(istShifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns UTC ISO bounds [startIso, endIso) covering the IST calendar day containing `date`.
 */
export function getIstDayBoundsUtc(date: Date = new Date()): {
  dateStr: string;
  startIso: string;
  endIso: string;
} {
  const dateStr = getIstDateString(date);
  const startUtcMs = Date.parse(`${dateStr}T00:00:00.000Z`) - IST_OFFSET_MS;
  const endUtcMs = startUtcMs + 24 * 60 * 60 * 1000;
  return {
    dateStr,
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  };
}

export function formatIstDateTime(
  isoString: string | null | undefined,
  _locale: string = "en"
): string {
  void _locale;
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
