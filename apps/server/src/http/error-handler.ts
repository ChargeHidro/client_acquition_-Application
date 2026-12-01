import type { Logger } from "@caa/logger";
import type { FieldErrors } from "@caa/shared";
import { firstFieldErrors } from "@caa/shared";
import type { ErrorRequestHandler, Response } from "express";
import { ZodError } from "zod";
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  isExposedClientError,
} from "./http-errors.ts";

const INTERNAL_ERROR_MESSAGE = "Something went wrong on the server.";
const INVALID_REQUEST_MESSAGE = "Some fields are not valid.";

function sendError(
  response: Response,
  status: number,
  message: string,
  fieldErrors?: FieldErrors,
): void {
  response.status(status).json({ error: { message, ...(fieldErrors && { fieldErrors }) } });
}

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _request, response, _next) => {
    if (error instanceof ZodError) {
      sendError(response, 400, INVALID_REQUEST_MESSAGE, firstFieldErrors(error));
      return;
    }
    if (error instanceof NotFoundError) {
      sendError(response, 404, error.message);
      return;
    }
    if (error instanceof ConflictError) {
      sendError(response, 409, error.message);
      return;
    }
    if (error instanceof ServiceUnavailableError) {
      sendError(response, 503, error.message);
      return;
    }
    if (isExposedClientError(error)) {
      sendError(response, error.status, error.message);
      return;
    }
    logger.error({ err: error }, "Unhandled request error");
    sendError(response, 500, INTERNAL_ERROR_MESSAGE);
  };
}
