import { getRuntimeSafetyConfig } from "@/lib/env";
import type { BusinessMode } from "@/types/domain";
import { mockCommunicationsProvider } from "./mock-provider";
import type { CommunicationsProvider } from "./provider";
import { TwilioCommunicationsProvider } from "./twilio/adapter";

const dormantTwilioProvider = new TwilioCommunicationsProvider();

/**
 * Resolves the communications provider for a given business mode.
 * Demo businesses ALWAYS resolve MockCommunicationsProvider regardless of env vars.
 */
export function resolveCommunicationsProvider(businessMode: BusinessMode): CommunicationsProvider {
  if (businessMode === "demo") {
    return mockCommunicationsProvider;
  }

  const runtime = getRuntimeSafetyConfig();
  if (
    runtime.communicationsProvider === "twilio" &&
    runtime.liveSmsEnabled &&
    !runtime.globalSmsKillSwitch
  ) {
    return dormantTwilioProvider;
  }

  return mockCommunicationsProvider;
}
