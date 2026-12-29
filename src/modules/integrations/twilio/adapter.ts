import crypto from "crypto";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { normalizePhoneNumber } from "@/lib/phone";
import { estimateSmsSegments } from "@/modules/consent/rules";
import { withServiceRole } from "@/modules/db/pglite";
import type {
  CommunicationsProvider,
  SendSmsRequest,
  SendSmsResult,
} from "@/modules/integrations/provider";
import type { BusinessPhoneSettingsRecord, BusinessRecord } from "@/types/domain";

/**
 * Computes the exact Twilio HMAC-SHA1 signature over URL + alphabetically sorted POST params.
 */
export function computeTwilioWebhookSignature(
  authToken: string,
  url: string,
  formParams: Record<string, string>
): string {
  const sortedKeys = Object.keys(formParams).sort();
  let payload = url;
  for (const key of sortedKeys) {
    payload += key + (formParams[key] ?? "");
  }
  return crypto.createHmac("sha1", authToken).update(payload, "utf8").digest("base64");
}

export function verifyTwilioWebhookSignature(params: {
  authToken: string | undefined;
  signatureHeader: string | null;
  url: string;
  formParams: Record<string, string>;
}): boolean {
  const token = params.authToken?.trim();
  const provided = params.signatureHeader?.trim();
  if (!token || !provided) return false;

  const expected = computeTwilioWebhookSignature(token, params.url, params.formParams);
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildVoiceConsentGatherTwiml(params: {
  promptText: string;
  consentActionUrl: string;
  fallbackDialActionUrl: string;
}): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Response>`,
    `  <Gather input="dtmf" numDigits="1" timeout="4" action="${escapeXml(params.consentActionUrl)}" method="POST">`,
    `    <Say>${escapeXml(params.promptText)}</Say>`,
    `  </Gather>`,
    `  <Redirect method="POST">${escapeXml(params.fallbackDialActionUrl)}</Redirect>`,
    `</Response>`,
  ].join("\n");
}

export function buildDialDestinationTwiml(params: {
  destinationE164: string;
  callerIdE164: string;
  ringTimeoutSeconds: number;
  dialStatusCallbackUrl: string;
}): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Response>`,
    `  <Dial record="do-not-record" timeout="${Number(params.ringTimeoutSeconds) || 20}" callerId="${escapeXml(params.callerIdE164)}" action="${escapeXml(params.dialStatusCallbackUrl)}" method="POST">${escapeXml(params.destinationE164)}</Dial>`,
    `</Response>`,
  ].join("\n");
}

export function buildMessageTwiml(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(body)}</Message></Response>`;
}

export function buildEmptyTwiml(sayText?: string): string {
  if (!sayText) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say>${escapeXml(sayText)}</Say><Hangup/></Response>`;
}

/**
 * Computes the canonical external webhook URL that Twilio signed, using the configured
 * NEXT_PUBLIC_APP_URL origin (so reverse proxies/TLS termination work without trusting spoofable Host headers).
 */
export function resolveCanonicalWebhookUrl(requestUrl: string): string {
  const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configuredAppUrl) return requestUrl;
  try {
    const parsedReq = new URL(requestUrl);
    const parsedApp = new URL(configuredAppUrl);
    return `${parsedApp.origin}${parsedReq.pathname}${parsedReq.search}`;
  } catch {
    return requestUrl;
  }
}

/**
 * Dormant Twilio adapter.
 * Refuses all network calls unless LIVE_SMS_ENABLED=true, GLOBAL_SMS_KILL_SWITCH=false,
 * COMMUNICATIONS_PROVIDER=twilio, and valid server credentials exist.
 */
export class TwilioCommunicationsProvider implements CommunicationsProvider {
  public readonly name = "twilio" as const;

  async sendSms(request: SendSmsRequest): Promise<SendSmsResult> {
    const runtime = getRuntimeSafetyConfig();
    if (runtime.globalSmsKillSwitch) {
      throw new AppError(
        "Twilio send blocked: GLOBAL_SMS_KILL_SWITCH is true.",
        503,
        "GLOBAL_KILL_SWITCH"
      );
    }
    if (!runtime.liveSmsEnabled || runtime.communicationsProvider !== "twilio") {
      throw new AppError(
        "Twilio send blocked: LIVE_SMS_ENABLED is false or provider is not twilio.",
        503,
        "LIVE_SMS_DISABLED"
      );
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    if (!accountSid || !authToken) {
      throw new AppError(
        "Twilio server credentials are not configured.",
        503,
        "TWILIO_NOT_CONFIGURED"
      );
    }

    if (!request.consentRecordId) {
      throw new AppError(
        "Twilio send refused without a verified consentRecordId.",
        403,
        "NO_VALID_CONSENT"
      );
    }

    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
    const form = new URLSearchParams();
    form.set("To", request.to);
    if (process.env.TWILIO_MESSAGING_SERVICE_SID?.trim()) {
      form.set("MessagingServiceSid", process.env.TWILIO_MESSAGING_SERVICE_SID.trim());
    } else {
      form.set("From", request.from);
    }
    form.set("Body", request.body);
    const statusCallbackUrl = `${runtime.appUrl.replace(/\/$/, "")}/api/webhooks/twilio/sms-status`;
    if (statusCallbackUrl.startsWith("https://")) {
      form.set("StatusCallback", statusCallbackUrl);
    }

    const basicAuth = Buffer.from(`${accountSid}:${authToken}`, "utf8").toString("base64");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10_000),
    });

    const payload = (await response.json()) as {
      sid?: string;
      status?: string;
      error_code?: number | string | null;
    };

    if (!response.ok || !payload.sid) {
      return {
        provider: "twilio",
        providerMessageSid: `SM_err_${crypto.randomBytes(6).toString("hex")}`,
        deliveryStatus: "failed",
        segmentCount: estimateSmsSegments(request.body),
        errorCode: String(payload.error_code ?? response.status),
      };
    }

    return {
      provider: "twilio",
      providerMessageSid: payload.sid,
      deliveryStatus: payload.status === "delivered" ? "delivered" : "queued",
      segmentCount: estimateSmsSegments(request.body),
    };
  }

  verifyWebhookSignature(params: {
    signatureHeader: string | null;
    url: string;
    formParams: Record<string, string>;
  }): boolean {
    return verifyTwilioWebhookSignature({
      authToken: process.env.TWILIO_AUTH_TOKEN,
      signatureHeader: params.signatureHeader,
      url: params.url,
      formParams: params.formParams,
    });
  }
}

export async function parseAndVerifyTwilioWebhookRequest(
  request: Request,
  options: {
    requireVoiceEnabled?: boolean;
    requireSmsEnabled?: boolean;
    allowDuringKillSwitch?: boolean;
  }
): Promise<Record<string, string>> {
  const runtime = getRuntimeSafetyConfig();

  if (options.requireVoiceEnabled && !runtime.liveCallsEnabled) {
    throw new AppError(
      "Dormant Twilio voice webhook rejected because LIVE_CALLS_ENABLED=false.",
      503,
      "LIVE_CALLS_DISABLED"
    );
  }

  if (
    options.requireSmsEnabled &&
    (!runtime.liveSmsEnabled || (!options.allowDuringKillSwitch && runtime.globalSmsKillSwitch))
  ) {
    throw new AppError(
      "Dormant Twilio SMS webhook rejected because LIVE_SMS_ENABLED=false or GLOBAL_SMS_KILL_SWITCH=true.",
      503,
      "LIVE_SMS_DISABLED"
    );
  }

  const rawText = await request.text();
  const searchParams = new URLSearchParams(rawText);
  const formParams: Record<string, string> = {};
  for (const [k, v] of searchParams.entries()) {
    formParams[k] = v;
  }

  const signature = request.headers.get("x-twilio-signature");
  const externalUrl = resolveCanonicalWebhookUrl(request.url);

  const isValid = verifyTwilioWebhookSignature({
    authToken: process.env.TWILIO_AUTH_TOKEN,
    signatureHeader: signature,
    url: externalUrl,
    formParams,
  });

  if (!isValid) {
    throw new AppError(
      "Invalid or missing X-Twilio-Signature header.",
      403,
      "INVALID_WEBHOOK_SIGNATURE"
    );
  }

  return formParams;
}

/**
 * Resolves the tenant business strictly from the called Twilio tracking number or SID
 * stored in business_phone_settings — never from untrusted caller query parameters.
 */
export async function resolveBusinessByTwilioTrackingNumber(toNumberRaw: string | undefined) {
  if (!toNumberRaw) {
    throw new AppError("Missing called tracking number.", 400, "MISSING_TO_NUMBER");
  }
  const norm = normalizePhoneNumber(toNumberRaw);
  const lookupNumber = norm.e164 || toNumberRaw.trim();

  return withServiceRole(async (tx) => {
    const res = await tx.query<
      BusinessPhoneSettingsRecord & {
        biz_name: string;
        biz_display_name: string | null;
        biz_mode: "demo" | "live";
      }
    >(
      `SELECT
         bps.*,
         b.name AS biz_name,
         b.display_name AS biz_display_name,
         b.mode AS biz_mode
       FROM public.business_phone_settings bps
       JOIN public.businesses b ON b.id = bps.business_id
       WHERE bps.tracking_phone_number = $1
       LIMIT 1;`,
      [lookupNumber]
    );
    const match = res.rows[0];
    if (!match) {
      throw new AppError(
        "No business configured for this tracking number.",
        404,
        "TRACKING_NUMBER_UNASSIGNED"
      );
    }

    const bizRes = await tx.query<BusinessRecord>(
      `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
      [match.business_id]
    );

    return {
      business: bizRes.rows[0]!,
      phoneSettings: match,
    };
  });
}

export function twimlXmlResponse(xml: string, status = 200): Response {
  return new Response(xml, {
    status,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
