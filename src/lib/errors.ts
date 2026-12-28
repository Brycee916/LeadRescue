import { NextResponse } from "next/server";
import { ZodError } from "zod";
import crypto from "crypto";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function createRequestId(): string {
  return `req_${crypto.randomBytes(6).toString("hex")}`;
}

export function jsonSuccess<T>(data: T, status = 200, requestId = createRequestId()) {
  return NextResponse.json(
    {
      ok: true,
      requestId,
      data,
    },
    {
      status,
      headers: { "x-request-id": requestId },
    }
  );
}

export function handleApiError(error: unknown, requestId = createRequestId()) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        ok: false,
        requestId,
        error: {
          code: error.code,
          message: error.message,
        },
      },
      {
        status: error.statusCode,
        headers: { "x-request-id": requestId },
      }
    );
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    const fieldPath = firstIssue?.path?.join(".") || "input";
    return NextResponse.json(
      {
        ok: false,
        requestId,
        error: {
          code: "VALIDATION_ERROR",
          message: `${fieldPath}: ${firstIssue?.message ?? "Invalid request input."}`,
          issues: error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
      },
      {
        status: 400,
        headers: { "x-request-id": requestId },
      }
    );
  }

  // Log safe summary server-side without leaking secrets or stack traces to clients
  const safeName = error instanceof Error ? error.name : "UnknownError";
  console.error(JSON.stringify({ level: "error", requestId, errorType: safeName }));

  return NextResponse.json(
    {
      ok: false,
      requestId,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred. Reference the request ID if this persists.",
      },
    },
    {
      status: 500,
      headers: { "x-request-id": requestId },
    }
  );
}
