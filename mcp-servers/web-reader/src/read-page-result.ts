import { z } from "zod";

export const READ_PAGE_TOOL = "read_page";

export const readPageResultShape = {
  url: z.url(),
  status: z.number().int(),
  title: z.string().nullable(),
  text: z.string(),
  truncated: z.boolean(),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  links: z.array(z.object({ url: z.url(), text: z.string() })),
  emails: z.array(z.string()),
  phones: z.array(z.string()),
  profileLinks: z.array(z.url()),
};

export const readPageResultSchema = z.object(readPageResultShape);

export type ReadPageResult = z.infer<typeof readPageResultSchema>;
