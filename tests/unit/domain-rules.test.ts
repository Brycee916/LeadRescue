import { describe, expect, it } from "vitest";
import { buildCsvDocument, escapeCsvCell } from "@/lib/csv";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/crypto";
import { maskPhoneForLogs, normalizePhoneNumber } from "@/lib/phone";
import { calculateMedian } from "@/modules/analytics/service";
import { hashPasswordLocal, verifyPasswordLocal } from "@/modules/db/seed";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/rate-limit";
import {
  classifyInboundSmsKeyword,
  estimateSmsSegments,
  evaluateOutboundSmsGate,
  getStartOfLocalDayIso,
  isMissedCallEligibleForLead,
  isWithinQuietHours,
  normalizeProviderCallStatus,
  renderServiceFollowupTemplate,
} from "@/modules/consent/rules";
import type { RuntimeSafetyConfig } from "@/lib/env";

const SAFE_RUNTIME: RuntimeSafetyConfig = {
  appUrl: "http://localhost:3000",
  communicationsProvider: "mock",
  liveCallsEnabled: false,
  liveSmsEnabled: false,
  globalSmsKillSwitch: true,
  maxSmsPerBusinessPerDay: 25,
  hasSupabaseEnv: false,
  hasTwilioEnv: false,
};

describe("Phone normalization & E.164 validation", () => {
  it("normalizes formatted US numbers to strict E.164", () => {
    const res = normalizePhoneNumber("(503) 555-0142");
    expect(res.valid).toBe(true);
    expect(res.e164).toBe("+15035550142");
    expect(res.last4).toBe("0142");
  });

  it("rejects invalid or incomplete phone numbers", () => {
    expect(normalizePhoneNumber("").valid).toBe(false);
    expect(normalizePhoneNumber("12345").valid).toBe(false);
    expect(normalizePhoneNumber("not-a-phone").valid).toBe(false);
  });

  it("masks phone numbers safely for diagnostic logs", () => {
    expect(maskPhoneForLogs("+15035550142")).toBe("***-***-0142");
    expect(maskPhoneForLogs(null)).toBe("[none]");
  });
});

describe("Destination phone encryption & salted password hashing", () => {
  it("encrypts with random IV and decrypts losslessly", () => {
    const c1 = encryptSensitiveValue("+15035550100");
    const c2 = encryptSensitiveValue("+15035550100");
    expect(c1).not.toBe(c2);
    expect(c1).not.toContain("5035550100");
    expect(decryptSensitiveValue(c1)).toBe("+15035550100");
    expect(decryptSensitiveValue("corrupted:data")).toBeNull();
  });

  it("uses unique per-user salts for scrypt password hashing and rejects mismatches", () => {
    const h1 = hashPasswordLocal("StrongPass2026!");
    const h2 = hashPasswordLocal("StrongPass2026!");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt$")).toBe(true);
    expect(verifyPasswordLocal("StrongPass2026!", h1)).toBe(true);
    expect(verifyPasswordLocal("WrongPass2026!", h1)).toBe(false);
    expect(verifyPasswordLocal("StrongPass2026!", "legacy_plain")).toBe(false);
  });

  it("fails closed when REQUIRE_PROD_SECRETS is set without a 32+ char encryption secret", () => {
    const prevFlag = process.env.REQUIRE_PROD_SECRETS;
    const prevSecret = process.env.PHONE_ENCRYPTION_SECRET;
    process.env.REQUIRE_PROD_SECRETS = "true";
    delete process.env.PHONE_ENCRYPTION_SECRET;
    try {
      expect(() => encryptSensitiveValue("+15035550100")).toThrow(/32 characters|required/i);
    } finally {
      if (prevFlag === undefined) delete process.env.REQUIRE_PROD_SECRETS;
      else process.env.REQUIRE_PROD_SECRETS = prevFlag;
      if (prevSecret === undefined) delete process.env.PHONE_ENCRYPTION_SECRET;
      else process.env.PHONE_ENCRYPTION_SECRET = prevSecret;
    }
  });

  it("enforces bounded sliding-window rate limiting", () => {
    resetRateLimitsForTests();
    expect(checkRateLimit("k1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("k1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("k1", 2, 60_000).allowed).toBe(false);
    resetRateLimitsForTests();
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+15035550141")).toBe("'+15035550141");
    expect(escapeCsvCell("Hello, \"Plumber\"")).toBe('"Hello, ""Plumber"""');
    const doc = buildCsvDocument(["Name", "Note"], [["Rachel", "=SUM(A1:A2)"]]);
    expect(doc.startsWith("\uFEFFName,Note\r\n")).toBe(true);
    expect(doc).toContain("Rachel,'=SUM(A1:A2)");
  });
});

describe("Call outcome normalization & missed-call lead eligibility", () => {
  it("maps provider statuses accurately and keeps answered calls ineligible for missed leads", () => {
    expect(normalizeProviderCallStatus("completed")).toBe("answered");
    expect(normalizeProviderCallStatus("answered")).toBe("answered");
    expect(normalizeProviderCallStatus("no-answer")).toBe("no_answer");
    expect(normalizeProviderCallStatus("busy")).toBe("busy");
    expect(normalizeProviderCallStatus("failed")).toBe("failed");
    expect(normalizeProviderCallStatus("canceled")).toBe("canceled");
    expect(normalizeProviderCallStatus("mystery_state")).toBe("unknown");

    expect(isMissedCallEligibleForLead("answered")).toBe(false);
    expect(isMissedCallEligibleForLead("canceled")).toBe(false);
    expect(isMissedCallEligibleForLead("unknown")).toBe(false);
    expect(isMissedCallEligibleForLead("no_answer")).toBe(true);
    expect(isMissedCallEligibleForLead("busy")).toBe(true);
    expect(isMissedCallEligibleForLead("failed")).toBe(true);
  });
});

describe("STOP/opt-out and HELP keyword classification", () => {
  it("recognizes all required carrier and FCC opt-out keywords case-insensitively", () => {
    for (const word of [
      "stop",
      "STOP!",
      "StopAll",
      "unsubscribe",
      "CANCEL.",
      "end",
      "QUIT",
      "revoke",
      "REVOKE!",
      "optout",
      "opt out",
      "OPT   OUT.",
    ]) {
      const res = classifyInboundSmsKeyword(word);
      expect(res.kind).toBe("OPT_OUT");
    }
  });

  it("recognizes HELP/INFO without confusing normal service sentences", () => {
    expect(classifyInboundSmsKeyword("help").kind).toBe("HELP");
    expect(classifyInboundSmsKeyword("INFO?").kind).toBe("HELP");
    expect(
      classifyInboundSmsKeyword("Can you help stop a pipe leak in my basement?").kind
    ).toBe("MESSAGE");
  });
});

describe("Quiet hours, daily caps & server-side outbound SMS consent gate", () => {
  it("computes DST-safe local midnight for daily SMS cap windows", () => {
    // 2026-12-29T02:00:00Z is 6:00 PM PST on Dec 28 -> local day started Dec 28 08:00:00Z
    expect(
      getStartOfLocalDayIso(new Date("2026-12-29T02:00:00Z"), "America/Los_Angeles")
    ).toBe("2026-12-28T08:00:00.000Z");

    // Summer PDT (UTC-7): 2026-07-15T18:00:00Z is 11:00 AM PDT -> started 07:00:00Z
    expect(
      getStartOfLocalDayIso(new Date("2026-07-15T18:00:00Z"), "America/Los_Angeles")
    ).toBe("2026-07-15T07:00:00.000Z");

    // Invalid timezone safely falls back to UTC midnight
    expect(
      getStartOfLocalDayIso(new Date("2026-12-28T15:30:00Z"), "Invalid/Timezone")
    ).toBe("2026-12-28T00:00:00.000Z");
  });

  it("detects overnight quiet hours in business timezone", () => {
    // 05:30 UTC is 21:30 PT (within 21:00 -> 08:00 quiet window)
    const lateNightPt = new Date("2026-12-28T05:30:00Z");
    expect(isWithinQuietHours(lateNightPt, "America/Los_Angeles", "21:00", "08:00")).toBe(true);

    // 19:00 UTC is 11:00 PT (outside 21:00 -> 08:00 quiet window)
    const middayPt = new Date("2026-12-28T19:00:00Z");
    expect(isWithinQuietHours(middayPt, "America/Los_Angeles", "21:00", "08:00")).toBe(false);
  });

  it("blocks outbound SMS whenever consent is absent, denied, unknown, or revoked", () => {
    for (const state of ["not_requested", "denied", "unknown", "revoked"] as const) {
      const decision = evaluateOutboundSmsGate({
        businessMode: "demo",
        isContactSuppressed: false,
        consentState: state,
        activeConsentRecordId: "consent_1",
        sentTodayCount: 0,
        businessDailyCap: 25,
        timezone: "America/Los_Angeles",
        quietHoursStart: "21:00",
        quietHoursEnd: "08:00",
        enforceQuietHours: false,
        phoneSettingsSmsEnabled: false,
        phoneSettingsSmsMode: "test",
        runtimeConfig: SAFE_RUNTIME,
      });
      expect(decision.allowed).toBe(false);
      if (!decision.allowed) {
        expect(decision.code).toBe("NO_VALID_CONSENT");
      }
    }
  });

  it("blocks suppressed contacts even if a consent record ID is passed", () => {
    const decision = evaluateOutboundSmsGate({
      businessMode: "demo",
      isContactSuppressed: true,
      consentState: "granted_service_followup",
      activeConsentRecordId: "consent_1",
      sentTodayCount: 0,
      businessDailyCap: 25,
      timezone: "America/Los_Angeles",
      quietHoursStart: "21:00",
      quietHoursEnd: "08:00",
      enforceQuietHours: false,
      phoneSettingsSmsEnabled: true,
      phoneSettingsSmsMode: "test",
      runtimeConfig: SAFE_RUNTIME,
    });
    expect(decision).toEqual({
      allowed: false,
      code: "CONTACT_SUPPRESSED",
      reason: expect.stringContaining("STOP"),
    });
  });

  it("enforces daily cap and quiet hours", () => {
    const capBlocked = evaluateOutboundSmsGate({
      businessMode: "demo",
      isContactSuppressed: false,
      consentState: "granted_service_followup",
      activeConsentRecordId: "consent_1",
      sentTodayCount: 10,
      businessDailyCap: 10,
      timezone: "America/Los_Angeles",
      quietHoursStart: "21:00",
      quietHoursEnd: "08:00",
      enforceQuietHours: false,
      phoneSettingsSmsEnabled: false,
      phoneSettingsSmsMode: "test",
      runtimeConfig: SAFE_RUNTIME,
    });
    expect(capBlocked.allowed).toBe(false);
    if (!capBlocked.allowed) expect(capBlocked.code).toBe("DAILY_CAP_REACHED");

    const quietBlocked = evaluateOutboundSmsGate({
      businessMode: "demo",
      isContactSuppressed: false,
      consentState: "granted_service_followup",
      activeConsentRecordId: "consent_1",
      sentTodayCount: 0,
      businessDailyCap: 25,
      timezone: "America/Los_Angeles",
      quietHoursStart: "21:00",
      quietHoursEnd: "08:00",
      enforceQuietHours: true,
      phoneSettingsSmsEnabled: false,
      phoneSettingsSmsMode: "test",
      runtimeConfig: SAFE_RUNTIME,
      now: new Date("2026-12-28T06:00:00Z"), // 22:00 PT
    });
    expect(quietBlocked.allowed).toBe(false);
    if (!quietBlocked.allowed) expect(quietBlocked.code).toBe("QUIET_HOURS");
  });

  it("enforces GLOBAL_SMS_KILL_SWITCH and LIVE_SMS_ENABLED in live mode", () => {
    const killBlocked = evaluateOutboundSmsGate({
      businessMode: "live",
      isContactSuppressed: false,
      consentState: "granted_service_followup",
      activeConsentRecordId: "consent_1",
      sentTodayCount: 0,
      businessDailyCap: 25,
      timezone: "America/Los_Angeles",
      quietHoursStart: null,
      quietHoursEnd: null,
      enforceQuietHours: false,
      phoneSettingsSmsEnabled: true,
      phoneSettingsSmsMode: "live",
      runtimeConfig: SAFE_RUNTIME,
    });
    expect(killBlocked.allowed).toBe(false);
    if (!killBlocked.allowed) expect(killBlocked.code).toBe("GLOBAL_KILL_SWITCH");
  });

  it("renders approved template with opt-out disclosure and estimates segments", () => {
    const msg = renderServiceFollowupTemplate(
      "Hi from {{business_name}}, we missed your call.",
      "Harbor Plumbing"
    );
    expect(msg).toContain("Harbor Plumbing");
    expect(msg).toMatch(/STOP/i);
    expect(estimateSmsSegments(msg)).toBe(1);
    expect(calculateMedian([10, 2, 6])).toBe(6);
    expect(calculateMedian([2, 4, 8, 10])).toBe(6);
    expect(calculateMedian([])).toBeNull();
  });
});
