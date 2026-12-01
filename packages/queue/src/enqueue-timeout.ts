export const DEFAULT_ENQUEUE_TIMEOUT_MS = 5000;

export class EnqueueTimeoutError extends Error {
  override name = "EnqueueTimeoutError";
}

export async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new EnqueueTimeoutError(`Redis did not respond within ${String(timeoutMs)} ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
