import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/modules/auth/session";
import {
  getConversationMessages,
  sendManualConversationMessage,
} from "@/modules/conversations/service";

const sendMessageSchema = z.object({
  body: z.string().trim().min(1, "Enter a message.").max(1000),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { conversationId } = await context.params;
    const thread = await getConversationMessages(
      session.userId,
      session.businessId,
      conversationId
    );
    return jsonSuccess(thread, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const rl = checkRateLimit(`sms:manual:${session.businessId}:${session.userId}`, 30, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Rate limit reached. Please wait ${rl.retryAfterSeconds}s before sending again.`,
        429,
        "RATE_LIMITED"
      );
    }

    const { conversationId } = await context.params;
    const { body } = sendMessageSchema.parse(await request.json());

    const message = await sendManualConversationMessage({
      userId: session.userId,
      businessId: session.businessId,
      conversationId,
      body,
    });
    return jsonSuccess({ message }, 201, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
