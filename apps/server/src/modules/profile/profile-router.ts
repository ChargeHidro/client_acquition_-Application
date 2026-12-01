import type { Database } from "@caa/db";
import { profileSchema } from "@caa/shared";
import { Router } from "express";
import type { Kysely } from "kysely";
import { findProfile, saveProfile } from "./profile-repository.ts";

export function profileRouter(db: Kysely<Database>): Router {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.json(await findProfile(db));
  });

  router.put("/", async (request, response) => {
    const profile = profileSchema.parse(request.body);
    response.json(await saveProfile(db, profile));
  });

  return router;
}
