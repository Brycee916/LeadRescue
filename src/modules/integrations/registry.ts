import { getRuntimeSafetyConfig } from "@/lib/env";
import type { BusinessMode } from "@/types/domain";
import { mockCommunicationsProvider } from "./mock-provider";
import type { CommunicationsProvider } from "./provider";

let registeredLiveProvider: CommunicationsProvider | null = null;

export function registerLiveCommunicationsProvider(provider: CommunicationsProvider): void {
  registeredLiveProvider = provider;
}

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
    !runtime.globalSmsKillSwitch &&
    registeredLiveProvider
  ) {
    return registeredLiveProvider;
  }

  return mockCommunicationsProvider;
}
