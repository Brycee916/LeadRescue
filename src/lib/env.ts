export interface RuntimeSafetyConfig {
  appUrl: string;
  communicationsProvider: "mock" | "twilio";
  liveCallsEnabled: boolean;
  liveSmsEnabled: boolean;
  globalSmsKillSwitch: boolean;
  maxSmsPerBusinessPerDay: number;
  hasSupabaseEnv: boolean;
  hasTwilioEnv: boolean;
}

function parseBooleanFlag(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value === "") return defaultValue;
  return value.toLowerCase() === "true" || value === "1";
}

export function getRuntimeSafetyConfig(): RuntimeSafetyConfig {
  const providerRaw = (process.env.COMMUNICATIONS_PROVIDER ?? "mock").toLowerCase();
  const communicationsProvider = providerRaw === "twilio" ? "twilio" : "mock";

  const maxDailyParsed = Number.parseInt(process.env.MAX_SMS_PER_BUSINESS_PER_DAY ?? "25", 10);
  const maxSmsPerBusinessPerDay =
    Number.isFinite(maxDailyParsed) && maxDailyParsed >= 0 ? maxDailyParsed : 25;

  const hasSupabaseEnv = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );

  const hasTwilioEnv = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_PHONE_NUMBER?.trim()
  );

  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
    communicationsProvider,
    liveCallsEnabled: parseBooleanFlag(process.env.LIVE_CALLS_ENABLED, false),
    liveSmsEnabled: parseBooleanFlag(process.env.LIVE_SMS_ENABLED, false),
    globalSmsKillSwitch: parseBooleanFlag(process.env.GLOBAL_SMS_KILL_SWITCH, true),
    maxSmsPerBusinessPerDay,
    hasSupabaseEnv,
    hasTwilioEnv,
  };
}
