export class NotFoundError extends Error {
  override name = "NotFoundError";
}

export class ConflictError extends Error {
  override name = "ConflictError";
}

export class ServiceUnavailableError extends Error {
  override name = "ServiceUnavailableError";
}

interface ExposedHttpError extends Error {
  status: number;
  expose: true;
}

export function isExposedClientError(error: unknown): error is ExposedHttpError {
  return (
    error instanceof Error &&
    "status" in error &&
    "expose" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500 &&
    error.expose === true
  );
}
