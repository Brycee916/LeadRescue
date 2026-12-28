import crypto from "crypto";
import { estimateSmsSegments } from "@/modules/consent/rules";
import type {
  CommunicationsProvider,
  SendSmsRequest,
  SendSmsResult,
} from "./provider";

/**
 * Deterministic zero-cost mock communications provider.
 * Contains NO network transport or Twilio SDK calls; guarantees zero external calls in demo/tests.
 */
export class MockCommunicationsProvider implements CommunicationsProvider {
  public readonly name = "mock" as const;

  async sendSms(request: SendSmsRequest): Promise<SendSmsResult> {
    if (!request.consentRecordId) {
      throw new Error("MockCommunicationsProvider refused send without consentRecordId.");
    }

    const sid = `SM_mock_${crypto.randomBytes(8).toString("hex")}`;
    return {
      provider: "mock",
      providerMessageSid: sid,
      deliveryStatus: "simulated",
      segmentCount: estimateSmsSegments(request.body),
    };
  }

  verifyWebhookSignature(): boolean {
    // Mock provider never accepts external untrusted public provider webhooks
    return false;
  }
}

export const mockCommunicationsProvider = new MockCommunicationsProvider();
