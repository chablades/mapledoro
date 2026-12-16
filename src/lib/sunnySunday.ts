/*
  Sunny Sunday data parsing & fetching.
  Parses multi-week Sunny Sunday event listings from Discord messages.

  Architecture:
  - The public GET route calls fetchSunnySunday() to get data from Discord.
  - Vercel's CDN caches the response via Cache-Control headers (s-maxage).
  - No file-system caching — the CDN edge is the cache layer.
  - First visitor after cache expires triggers a Discord fetch; everyone else
    gets the cached response instantly.

  Supported Discord message formats:
  1. Discord timestamps:  ### __<t:1774137600:F> (<t:1774137600:R>)__
  2. Plain-text dates:    Saturday, February 28, 2026 4:00 PM (in 5 days)
*/
import { fetchDiscordMessages } from "./discord";

// -- Types ------------------------------------------------------------------

export interface SunnySundayWeek {
  date: string;        // e.g. "Saturday, February 28, 2026 4:00 PM"
  dateISO: string;     // ISO string for sorting / comparison
  details: string[];   // lines describing the perks
  isPast: boolean;
}

export interface SunnySundayPayload {
  weeks: SunnySundayWeek[];
  fetchedAt: string;
}

// -- Fetching ---------------------------------------------------------------

/**
 * Fetch the latest Sunny Sunday schedule directly from Discord,
 * parse it, and return the payload. Returns null if no data is available.
 */
// Nexon sometimes splits the upcoming schedule across several consecutive
// posts, so scan a handful of recent messages rather than just the newest.
const MESSAGES_TO_SCAN = 5;

export async function fetchSunnySunday(): Promise<SunnySundayPayload | null> {
  const channelId = process.env.DISCORD_CHANNEL_ID;
  if (!channelId) return null;

  const messages = await fetchDiscordMessages(channelId, MESSAGES_TO_SCAN);
  if (messages.length === 0) return null;

  // Merge weeks from every recent message, de-duping by start instant so a
  // schedule spanning multiple posts shows as one continuous list.
  const byISO = new Map<string, SunnySundayWeek>();
  for (const msg of messages) {
    for (const week of parseSunnySundayMessage(msg.content)) {
      if (!byISO.has(week.dateISO)) byISO.set(week.dateISO, week);
    }
  }
  if (byISO.size === 0) return null;

  // Past weeks are never displayed; drop them so the cached payload only
  // carries the upcoming schedule (empty off-season → panel shows "No data").
  const weeks = [...byISO.values()]
    .filter((w) => !w.isPast)
    .sort((a, b) => new Date(a.dateISO).getTime() - new Date(b.dateISO).getTime());

  return { weeks, fetchedAt: new Date().toISOString() };
}

// -- Parser -----------------------------------------------------------------

/** Matches a line that is a date header with a Discord timestamp tag, <t:UNIX:F> or
 *  <t:UNIX:f> -- the announcement's posted style has changed between updates (long-with-
 *  weekday vs. short), so both must match or a format switch silently empties the schedule.
 *  The tag must open the line (after markdown like `### __`): perk lines such as
 *  "Can be claimed until <t:...:F>" carry timestamps too and are details, not new weeks. */
const DISCORD_DATE_LINE_RE = /^[#_*>\s]*<t:(\d+):[Ff]>/;

/** Plain-text date: Saturday, February 28, 2026 4:00 PM */
const PLAIN_DATE_RE =
  /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+(\w+)\s+(\d{1,2}),?\s+(\d{4})\s+(\d{1,2}:\d{2}\s*[AP]M)/i;

const MONTH_MAP: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

/**
 * Compute when a Sunny Sunday event actually ends.
 * Events run from their listed start until the next Monday 00:00 UTC
 * (i.e. the MapleStory daily reset after Sunday).
 */
function getEventEndUTC(startDate: Date): Date {
  const d = new Date(startDate);
  const dayOfWeek = d.getUTCDay(); // 0=Sun, 6=Sat
  // Days until next Monday: Sat(6)->2, Sun(0)->1, Mon(1)->7, etc.
  const daysUntilMonday = ((8 - dayOfWeek) % 7) || 7;
  d.setUTCDate(d.getUTCDate() + daysUntilMonday);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// Sunny Sunday times are posted as Discord timestamps at 00:00 UTC — the GMS
// server reset, which is 5:00 PM Pacific the prior day. Format in Pacific (GMS
// server time) so the label names the actual event day, e.g.
// "Sunday, June 21, 2026 5:00 PM", not the UTC rollover into Monday midnight.
const PACIFIC_LABEL_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Format a Date as a readable label like "Sunday, June 21, 2026 5:00 PM" */
function formatDateLabel(d: Date): string {
  const parts = PACIFIC_LABEL_FMT.formatToParts(d);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")}, ${get("month")} ${get("day")}, ${get("year")} ${get("hour")}:${get("minute")} ${get("dayPeriod")}`;
}

function parseDateLine(line: string): { label: string; iso: string } | null {
  // Try Discord timestamp format first: <t:UNIX:F>
  const discordMatch = line.match(DISCORD_DATE_LINE_RE);
  if (discordMatch) {
    const unix = parseInt(discordMatch[1], 10);
    const d = new Date(unix * 1000);
    return { label: formatDateLabel(d), iso: d.toISOString() };
  }

  // Fall back to plain-text date format
  const m = line.match(PLAIN_DATE_RE);
  if (!m) return null;

  const [, , monthName, dayStr, yearStr, timePart] = m;
  const month = MONTH_MAP[monthName.toLowerCase()];
  if (month === undefined) return null;

  const day = parseInt(dayStr, 10);
  const year = parseInt(yearStr, 10);

  const tm = timePart.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  let hours = 0;
  let minutes = 0;
  if (tm) {
    hours = parseInt(tm[1], 10);
    minutes = parseInt(tm[2], 10);
    const isPM = tm[3].toUpperCase() === "PM";
    if (isPM && hours !== 12) hours += 12;
    if (!isPM && hours === 12) hours = 0;
  }

  const d = new Date(year, month, day, hours, minutes);
  const parenIdx = line.lastIndexOf("(");
  let label: string;
  if (parenIdx >= 0 && line.trimEnd().endsWith(")")) {
    label = line.slice(0, parenIdx).trim();
  } else {
    label = line.trim();
  }

  return { label, iso: d.toISOString() };
}

/** Strip markdown formatting, Discord timestamp tags, and custom emoji tags from detail lines */
function cleanDetail(line: string): string {
  return line
    .replace(/<t:\d+:R>/g, "")          // drop relative "in 5 days" timestamps
    .replace(/<t:(\d+):[A-Za-z]>/g, (_, unix: string) => formatDateLabel(new Date(Number(unix) * 1000)))
    .replace(/<a?:\w+:\d+>/g, "")       // remove custom emoji tags, e.g. <a:animated_sparkle:123>
    .replace(/^-\s*/, "")               // remove leading "- "
    .replace(/^\*\s*/, "  • ")          // convert "* " sub-items to indented bullet
    .replace(/\*/g, "")                 // remove remaining bold/italic markers
    .trim();
}

function processMessageLine(
  line: string,
  current: SunnySundayWeek | null,
  weeks: SunnySundayWeek[],
  now: Date,
): SunnySundayWeek | null {
  if (/^##\s/.test(line) && !DISCORD_DATE_LINE_RE.test(line)) return current;

  const parsed = parseDateLine(line);
  if (parsed) {
    if (current) weeks.push(current);
    return {
      date: parsed.label,
      dateISO: parsed.iso,
      details: [],
      isPast: getEventEndUTC(new Date(parsed.iso)) < now,
    };
  }

  if (!line || /^\(.*\)$/.test(line)) return current;

  if (current) {
    const cleaned = cleanDetail(line);
    if (cleaned) current.details.push(cleaned);
  }
  return current;
}

function parseSunnySundayMessage(content: string): SunnySundayWeek[] {
  const lines = content.split("\n");
  const weeks: SunnySundayWeek[] = [];
  let current: SunnySundayWeek | null = null;
  const now = new Date();

  for (const raw of lines) {
    current = processMessageLine(raw.trim(), current, weeks, now);
  }

  if (current) weeks.push(current);
  weeks.sort((a, b) => new Date(a.dateISO).getTime() - new Date(b.dateISO).getTime());

  return weeks;
}
