import type { MessageDeliveryStatus } from "@/types/domain";

export interface SendSmsRequest {
  to: string;
  from: string;
  body: string;
  businessId: string;
  consentRecordId: string;
}

export interface SendSmsResult {
  provider: "mock" | "twilio";
  providerMessageSid: string;
  deliveryStatus: MessageDeliveryStatus;
  segmentCount: number;
  errorCode?: string;
}

export interface VoiceWebhookInstruction {
  twiml: string;
}

export interface CommunicationsProvider {
  readonly name: "mock" | "twilio";
  sendSms(request: SendSmsRequest): Promise<SendSmsResult>;
  verifyWebhookSignature(params: {
    signatureHeader: string | null;
    url: string;
    formParams: Record<string, string>;
  }): boolean;
}
