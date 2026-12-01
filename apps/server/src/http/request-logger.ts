import type { Logger } from "@caa/logger";
import type { RequestHandler } from "express";

export function requestLogger(logger: Logger): RequestHandler {
  return (request, response, next) => {
    const startedAt = performance.now();
    response.on("finish", () => {
      logger.info(
        {
          method: request.method,
          path: request.path,
          status: response.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        },
        "Request handled",
      );
    });
    next();
  };
}
