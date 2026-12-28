import { parsePhoneNumberFromString } from "libphonenumber-js";

export interface NormalizedPhoneResult {
  valid: boolean;
  e164: string | null;
  nationalDisplay: string | null;
  last4: string | null;
  error?: string;
}

/**
 * Normalizes and validates phone numbers into strict E.164 format (default country US).
 */
export function normalizePhoneNumber(rawInput: string): NormalizedPhoneResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      e164: null,
      nationalDisplay: null,
      last4: null,
      error: "Phone number is required.",
    };
  }

  const parsed = parsePhoneNumberFromString(trimmed, "US");
  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      e164: null,
      nationalDisplay: null,
      last4: null,
      error: "Enter a valid phone number (e.g. (503) 555-0142 or +15035550142).",
    };
  }

  const e164 = parsed.number;
  return {
    valid: true,
    e164,
    nationalDisplay: parsed.formatNational(),
    last4: e164.slice(-4),
  };
}

export function formatPhoneDisplay(e164OrRaw: string | null | undefined): string {
  if (!e164OrRaw) return "Not configured";
  const parsed = parsePhoneNumberFromString(e164OrRaw, "US");
  if (!parsed) return e164OrRaw;
  return parsed.country === "US" ? parsed.formatNational() : parsed.formatInternational();
}

export function maskPhoneForLogs(e164OrRaw: string | null | undefined): string {
  if (!e164OrRaw) return "[none]";
  const digits = e164OrRaw.replace(/\D/g, "");
  if (digits.length < 4) return "[redacted]";
  return `***-***-${digits.slice(-4)}`;
}
