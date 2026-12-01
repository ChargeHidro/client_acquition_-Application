import { z } from "zod";

export const FIND_BUSINESSES_TOOL = "find_businesses";
export const OSM_ATTRIBUTION = "© OpenStreetMap contributors (ODbL)";
export const MAX_PLACES = 200;

export const businessKinds = ["factory", "office", "logistics", "healthcare", "education"] as const;

export type BusinessKind = (typeof businessKinds)[number];

export const findBusinessesInputShape = {
  area: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[\p{L}\p{N} .,'()-]+$/u, "Use only letters, numbers and simple punctuation")
    .describe("Name of a city or district as it appears on OpenStreetMap, e.g. Gurugram"),
  kinds: z.array(z.enum(businessKinds)).min(1).describe("Which kinds of places to look for"),
  limit: z.number().int().min(1).max(MAX_PLACES).default(100).describe("At most this many"),
};

export const findBusinessesInputSchema = z.object(findBusinessesInputShape);

export type FindBusinessesInput = z.infer<typeof findBusinessesInputSchema>;

export const placeSchema = z.object({
  osmId: z.string(),
  name: z.string(),
  website: z.url(),
  address: z.string().nullable(),
});

export type Place = z.infer<typeof placeSchema>;

export const findBusinessesResultShape = {
  area: z.string(),
  places: z.array(placeSchema),
  attribution: z.string(),
};

export const findBusinessesResultSchema = z.object(findBusinessesResultShape);

export type FindBusinessesResult = z.infer<typeof findBusinessesResultSchema>;
