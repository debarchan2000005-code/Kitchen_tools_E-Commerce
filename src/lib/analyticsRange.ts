
const IST_TZ = "Asia/Kolkata";
const IST_OFFSET = "+05:30";

export type PresetKey =
  | "today"
  | "yesterday"
  | "last3d"
  | "last7d"
  | "last15d"
  | "last30d"
  | "last3m"
  | "last6m"
  | "last12m"
  | "all"
  | "custom";

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last3d", label: "Last 3 days" },
  { key: "last7d", label: "Last 7 days" },
  { key: "last15d", label: "Last 15 days" },
  { key: "last30d", label: "Last 30 days" },
  { key: "last3m", label: "Last 3 months" },
  { key: "last6m", label: "Last 6 months" },
  { key: "last12m", label: "Last 12 months" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom range" },
];

export interface DateRangeState {
  preset: PresetKey;
  /** YYYY-MM-DD, used only when preset === "custom" */
  customFrom: string;
  customTo: string;
  compare: boolean;
}

export const DEFAULT_RANGE: DateRangeState = {
  preset: "last30d",
  customFrom: "",
  customTo: "",
  compare: true,
};

export interface ResolvedRange {
  /** Stable identity for effect dependencies. */
  key: string;
  from: string | null;
  to: string | null;
  prevFrom: string | null;
  prevTo: string | null;
  label: string;
  prevLabel: string | null;
  isAllTime: boolean;
}

export type RangeResult = { ok: true; range: ResolvedRange } | { ok: false; error: string };

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function istToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function parseYmd(ymd: string): [number, number, number] {
  const [y, m, d] = ymd.split("-").map(Number);
  return [y, m, d];
}

function addDays(ymd: string, n: number): string {
  const [y, m, d] = parseYmd(ymd);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function addMonths(ymd: string, n: number): string {
  const [y, m, d] = parseYmd(ymd);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const daysInMonth = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();
  target.setUTCDate(Math.min(d, daysInMonth));
  return target.toISOString().slice(0, 10);
}

function diffDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

function istStart(ymd: string): string {
  return new Date(`${ymd}T00:00:00${IST_OFFSET}`).toISOString();
}

function fmtDay(ymd: string): string {
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function labelFor(from: string, toExclusive: string): string {
  const last = addDays(toExclusive, -1);
  return from === last ? fmtDay(from) : `${fmtDay(from)} – ${fmtDay(last)}`;
}

export function resolveRange(state: DateRangeState, now: Date = new Date()): RangeResult {
  const today = istToday(now);
  const tomorrow = addDays(today, 1);

  let from: string | null = null;
  let to: string | null = null;
  let months: number | null = null;

  switch (state.preset) {
    case "today":
      from = today;
      to = tomorrow;
      break;
    case "yesterday":
      from = addDays(today, -1);
      to = today;
      break;
    case "last3d":
      from = addDays(tomorrow, -3);
      to = tomorrow;
      break;
    case "last7d":
      from = addDays(tomorrow, -7);
      to = tomorrow;
      break;
    case "last15d":
      from = addDays(tomorrow, -15);
      to = tomorrow;
      break;
    case "last30d":
      from = addDays(tomorrow, -30);
      to = tomorrow;
      break;
    case "last3m":
    case "last6m":
    case "last12m": {
      months = state.preset === "last3m" ? 3 : state.preset === "last6m" ? 6 : 12;
      from = addMonths(tomorrow, -months);
      to = tomorrow;
      break;
    }
    case "all":
      break;
    case "custom": {
      if (!YMD.test(state.customFrom) || !YMD.test(state.customTo)) {
        return { ok: false, error: "Choose both a start and an end date." };
      }
      if (state.customFrom > state.customTo) {
        return { ok: false, error: "The start date must be on or before the end date." };
      }
      from = state.customFrom;
      to = addDays(state.customTo, 1);
      break;
    }
  }

  if (from === null || to === null) {
    return {
      ok: true,
      range: {
        key: "all",
        from: null,
        to: null,
        prevFrom: null,
        prevTo: null,
        label: "All time",
        prevLabel: null,
        isAllTime: true,
      },
    };
  }
  const prevFromYmd = months ? addMonths(from, -months) : addDays(from, -diffDays(from, to));
  const prevToYmd = from;

  const range: ResolvedRange = {
    key: `${from}|${to}|${state.compare ? prevFromYmd : "-"}`,
    from: istStart(from),
    to: istStart(to),
    prevFrom: state.compare ? istStart(prevFromYmd) : null,
    prevTo: state.compare ? istStart(prevToYmd) : null,
    label: labelFor(from, to),
    prevLabel: state.compare ? labelFor(prevFromYmd, prevToYmd) : null,
    isAllTime: false,
  };
  return { ok: true, range };
}
