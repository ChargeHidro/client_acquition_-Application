import { NotFoundError } from "../api/api-client.ts";

const FALLBACK_ERROR_MESSAGE = "Something went wrong. Please try again.";

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : FALLBACK_ERROR_MESSAGE;
}

export function isNotFound(error: unknown): boolean {
  return error instanceof NotFoundError;
}
