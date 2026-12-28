import type { RuntimeSafetyConfig } from "@/lib/env";
import type {
  BusinessMode,
  CallOutcome,
  ConsentState,
} from "@/types/domain";

const OPT_OUT_KEYWORDS = new Set([
  "STOP",
  "STOPALL",
  "UNSUBSCRIBE",
  "CANCEL",
  "END",
  "QUIT",
  "REVOKE",
  "OPTOUT",
  "OPT OUT",
]);

const HELP_KEYWORDS = new Set(["HELP", "INFO"]);

export type InboundKeywordClassification =
  | { kind: "OPT_OUT"; keyword: string }
  | { kind: "HELP"; keyword: string }
  | { kind: "MESSAGE" };

export function normalizeProviderCallStatus(rawStatus: string | null | undefined): CallOutcome {
  if (!rawStatus) return "unknown";
  const normalized = rawStatus.trim().toLowerCase().replace(/-/g, "_");
  switch (normalized) {
    case "answered":
    case "completed":
    case "in_progress":
      return "answered";
    case "no_answer":
    case "noanswer":
    case "unanswered":
      return "no_answer";
    case "busy":
      return "busy";
    case "failed":
      return "failed";
    case "canceled":
    case "cancelled":
      return "canceled";
    default:
      return "unknown";
  }
}

export function isMissedCallEligibleForLead(outcome: CallOutcome): boolean {
  return outcome === "no_answer" || outcome === "busy" || outcome === "failed";
}

export function classifyInboundSmsKeyword(body: string): InboundKeywordClassification {
  const cleaned = body
    .trim()
    .replace(/[.!?,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  if (OPT_OUT_KEYWORDS.has(cleaned)) {
    return { kind: "OPT_OUT", keyword: cleaned };
  }
  if (HELP_KEYWORDS.has(cleaned)) {
    return { kind: "HELP", keyword: cleaned };
  }
  return { kind: "MESSAGE" };
}

function parseTimeMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const parts = hhmm.split(":");
  if (parts.length < 2) return null;
  const hours = Number.parseInt(parts[0] ?? "", 10);
  const minutes = Number.parseInt(parts[1] ?? "", 10);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

function getTimeZoneOffsetMs(date: Date, timezone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    Number.parseInt(parts.find((p) => p.type === type)?.value ?? "0", 10);
  const hour = get("hour") % 24;
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    hour,
    get("minute"),
    get("second")
  );
  return asUtc - date.getTime();
}

/**
 * Returns the exact UTC ISO timestamp corresponding to 00:00:00 of the current
 * calendar day in the business's IANA timezone (DST-safe).
 */
export function getStartOfLocalDayIso(now: Date, timezone: string): string {
  const tz = timezone?.trim() || "America/Los_Angeles";
  try {
    const dayParts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);

    const year = Number.parseInt(dayParts.find((p) => p.type === "year")?.value ?? "", 10);
    const month = Number.parseInt(dayParts.find((p) => p.type === "month")?.value ?? "", 10);
    const day = Number.parseInt(dayParts.find((p) => p.type === "day")?.value ?? "", 10);

    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
      throw new Error("Invalid formatted date parts");
    }

    const utcGuess = Date.UTC(year, month - 1, day, 0, 0, 0);
    const offset1 = getTimeZoneOffsetMs(new Date(utcGuess), tz);
    const candidate = utcGuess - offset1;
    const offset2 = getTimeZoneOffsetMs(new Date(candidate), tz);
    return new Date(utcGuess - offset2).toISOString();
  } catch {
    return new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
    ).toISOString();
  }
}

export function getLocalMinutesInTimezone(date: Date, timezone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "America/Los_Angeles",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const hour = Number.parseInt(parts.find((p) => p.type === "hour")?.value ?? "12", 10);
    const minute = Number.parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
    return (hour % 24) * 60 + minute;
  } catch {
    return date.getUTCHours() * 60 + date.getUTCMinutes();
  }
}

export function isWithinQuietHours(
  now: Date,
  timezone: string,
  quietStart: string | null | undefined,
  quietEnd: string | null | undefined
): boolean {
  const startMin = parseTimeMinutes(quietStart);
  const endMin = parseTimeMinutes(quietEnd);
  if (startMin === null || endMin === null || startMin === endMin) {
    return false;
  }

  const currentMin = getLocalMinutesInTimezone(now, timezone);
  if (startMin < endMin) {
    // Same-day window, e.g. 13:00 to 15:00
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight window, e.g. 21:00 to 08:00
  return currentMin >= startMin || currentMin < endMin;
}

export interface OutboundSmsGateInput {
  businessMode: BusinessMode;
  isContactSuppressed: boolean;
  consentState: ConsentState;
  activeConsentRecordId: string | null;
  sentTodayCount: number;
  businessDailyCap: number;
  timezone: string;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  enforceQuietHours: boolean;
  phoneSettingsSmsEnabled: boolean;
  phoneSettingsSmsMode: "disabled" | "test" | "live";
  runtimeConfig: RuntimeSafetyConfig;
  now?: Date;
}

export type OutboundSmsBlockCode =
  | "CONTACT_SUPPRESSED"
  | "NO_VALID_CONSENT"
  | "DAILY_CAP_REACHED"
  | "QUIET_HOURS"
  | "GLOBAL_KILL_SWITCH"
  | "LIVE_SMS_DISABLED"
  | "BUSINESS_SMS_DISABLED";

export type OutboundSmsGateDecision =
  | {
      allowed: true;
      executionMode: "demo_simulated" | "live_provider";
      consentRecordId: string;
    }
  | {
      allowed: false;
      code: OutboundSmsBlockCode;
      reason: string;
    };

/**
 * Authoritative server-side gate checked before EVERY automatic or manual SMS transmission.
 */
export function evaluateOutboundSmsGate(input: OutboundSmsGateInput): OutboundSmsGateDecision {
  if (input.isContactSuppressed) {
    return {
      allowed: false,
      code: "CONTACT_SUPPRESSED",
      reason: "Recipient opted out (STOP) and is suppressed from outbound texts.",
    };
  }

  if (
    input.consentState !== "granted_service_followup" ||
    !input.activeConsentRecordId
  ) {
    return {
      allowed: false,
      code: "NO_VALID_CONSENT",
      reason:
        "No valid service-follow-up SMS consent on file. A missed call alone is not consent — call back manually.",
    };
  }

  const effectiveCap = Math.min(
    input.businessDailyCap,
    input.runtimeConfig.maxSmsPerBusinessPerDay
  );
  if (input.sentTodayCount >= effectiveCap) {
    return {
      allowed: false,
      code: "DAILY_CAP_REACHED",
      reason: `Daily SMS cap reached (${input.sentTodayCount}/${effectiveCap} messages sent today).`,
    };
  }

  if (
    input.enforceQuietHours &&
    isWithinQuietHours(
      input.now ?? new Date(),
      input.timezone,
      input.quietHoursStart,
      input.quietHoursEnd
    )
  ) {
    return {
      allowed: false,
      code: "QUIET_HOURS",
      reason: "Automated text suppressed because the business is currently within quiet hours.",
    };
  }

  if (input.businessMode === "demo") {
    return {
      allowed: true,
      executionMode: "demo_simulated",
      consentRecordId: input.activeConsentRecordId,
    };
  }

  // Live mode safety gates
  if (input.runtimeConfig.globalSmsKillSwitch) {
    return {
      allowed: false,
      code: "GLOBAL_KILL_SWITCH",
      reason: "Platform GLOBAL_SMS_KILL_SWITCH is active. Live SMS sending is blocked.",
    };
  }

  if (
    !input.runtimeConfig.liveSmsEnabled ||
    input.runtimeConfig.communicationsProvider !== "twilio"
  ) {
    return {
      allowed: false,
      code: "LIVE_SMS_DISABLED",
      reason: "LIVE_SMS_ENABLED is false or provider is still set to mock.",
    };
  }

  if (!input.phoneSettingsSmsEnabled || input.phoneSettingsSmsMode === "disabled") {
    return {
      allowed: false,
      code: "BUSINESS_SMS_DISABLED",
      reason: "SMS sending is disabled in this business's phone settings.",
    };
  }

  return {
    allowed: true,
    executionMode: "live_provider",
    consentRecordId: input.activeConsentRecordId,
  };
}

export function renderServiceFollowupTemplate(
  template: string,
  businessDisplayName: string
): string {
  const cleanName = businessDisplayName.trim() || "Our Plumbing Team";
  let rendered = template
    .replace(/\{\{\s*business_name\s*\}\}/gi, cleanName)
    .replace(/\[\s*Business Name\s*\]/gi, cleanName)
    .trim();

  if (!/stop/i.test(rendered)) {
    rendered = `${rendered} Reply STOP to opt out.`;
  }
  return rendered;
}

export function estimateSmsSegments(body: string): number {
  if (!body) return 0;
  // Detect non-GSM-7 basic characters
  const isAsciiGsmApprox = /^[\x00-\x7F]+$/.test(body);
  if (isAsciiGsmApprox) {
    return body.length <= 160 ? 1 : Math.ceil(body.length / 153);
  }
  return body.length <= 70 ? 1 : Math.ceil(body.length / 67);
}
