import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { logger } from "../logger.js";
import { isProd } from "../env.js";

/**
 * The error envelope from handoff/API_ENDPOINTS.md:
 *   { error: { code, message, field? } }
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;

  constructor(status: number, code: string, message: string, field?: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export const badRequest = (msg: string, field?: string) => new HttpError(400, "bad_request", msg, field);
export const unauthorized = (msg = "Authentication required") => new HttpError(401, "unauthorized", msg);
export const forbidden = (msg = "You do not have permission to do that") =>
  new HttpError(403, "forbidden", msg);
export const notFound = (what = "Resource") => new HttpError(404, "not_found", `${what} not found`);
export const conflict = (msg: string) => new HttpError(409, "conflict", msg);
export const unprocessable = (msg: string, field?: string) =>
  new HttpError(422, "unprocessable", msg, field);

/** Wraps an async handler so a rejected promise reaches the error middleware. */
export function handler<T extends Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: T, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.field ? { field: err.field } : {}) },
    });
    return;
  }

  if (err instanceof ZodError) {
    const first = err.issues[0];
    res.status(422).json({
      error: {
        code: "validation_failed",
        message: first?.message ?? "Validation failed",
        field: first?.path.join("."),
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // P2002 unique violation, P2025 record not found — the two the API surfaces.
    if (err.code === "P2002") {
      const target = (err.meta?.target as string[] | undefined)?.join(", ");
      res.status(409).json({
        error: { code: "duplicate", message: `Already exists${target ? `: ${target}` : ""}`, field: target },
      });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ error: { code: "not_found", message: "Resource not found" } });
      return;
    }
  }

  logger.error({ err }, "unhandled error");
  res.status(500).json({
    error: {
      code: "internal_error",
      message: isProd ? "Something went wrong" : String((err as Error)?.message ?? err),
    },
  });
}
