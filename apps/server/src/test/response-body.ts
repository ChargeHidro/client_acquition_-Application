import { z } from "zod";

const errorBodySchema = z.object({
  error: z.object({
    message: z.string(),
    fieldErrors: z.record(z.string(), z.string()).optional(),
  }),
});

interface ResponseWithBody {
  body: unknown;
}

export function bodyOf<T>(schema: z.ZodType<T>, response: ResponseWithBody): T {
  return schema.parse(response.body);
}

export function errorOf(response: ResponseWithBody) {
  return errorBodySchema.parse(response.body).error;
}
