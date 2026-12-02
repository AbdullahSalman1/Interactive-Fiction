/**
 * Routes for a single choice, mounted at /api/choices (see src/app.js).
 *
 *   PATCH  /api/choices/:id   change a choice's label and/or the scene it leads to
 *   DELETE /api/choices/:id   delete a choice
 *
 * A choice is an arrow in the story graph: it leaves one scene (fromSceneId)
 * and leads to another (toSceneId). Choices are CREATED through the scene they
 * leave from (POST /api/scenes/:id/choices in src/routes/scenes.js), so the
 * origin is fixed at creation and never changes afterwards.
 *
 * Errors are thrown as HttpError and turned into responses by errorHandler
 * (src/errors.js), which also maps Prisma's P2025 "record not found" to 404.
 *
 * Owner: Partner B.
 */
import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import { parseId, optionalString } from "../validation.js";

const router = Router();

/**
 * PATCH /api/choices/:id     body: { label?, toSceneId? }
 * Partial update: only the fields present in the request change.
 *
 * RULE 1 applies here as well as on creation: a choice may only lead to a
 * scene of its own story. If only creation checked it, a client could create
 * a valid choice and then PATCH its toSceneId into another story.
 *
 * 200 -> the updated choice.
 * 400 -> invalid label or toSceneId, the target scene does not exist,
 *        or the target belongs to another story (Rule 1).
 * 404 -> no choice has this id.
 */
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);

  // The scene the choice leaves from is loaded with it: its storyId is the
  // story the choice belongs to, which Rule 1 compares against.
  const choice = await prisma.choice.findUnique({
    where: { id },
    include: { fromScene: true },
  });
  if (!choice) {
    throw new HttpError(404, `choice ${id} not found`);
  }

  // A request without a JSON body leaves req.body undefined; `"x" in undefined`
  // would crash, so treat a missing body as "nothing sent".
  const input = req.body ?? {};

  // Only fields that were sent are copied into `data`. Building it field by
  // field also guarantees a client cannot change anything else (fromSceneId, id...).
  const data = {};

  if ("label" in input) {
    data.label = optionalString(input.label, "label");
  }

  if ("toSceneId" in input) {
    const toSceneId = parseId(input.toSceneId, "toSceneId");

    // The target is part of the body, not the URL: if it does not exist the
    // data sent is wrong, so 400 rather than 404.
    const target = await prisma.scene.findUnique({ where: { id: toSceneId } });
    if (!target) {
      throw new HttpError(400, `toSceneId ${toSceneId} does not exist`);
    }

    // RULE 1 - a choice stays inside its story. The database cannot enforce
    // this, because toSceneId may reference any scene of any story.
    if (target.storyId !== choice.fromScene.storyId) {
      throw new HttpError(
        400,
        `toSceneId ${toSceneId} is in a different story than choice ${id} (Rule 1)`
      );
    }
    data.toSceneId = toSceneId;
  }

  const updated = await prisma.choice.update({ where: { id }, data });
  res.json(updated);
});

/**
 * DELETE /api/choices/:id
 * 204 -> deleted. A 204 response has no body, so .end() and never .json().
 * 404 -> no choice has this id (Prisma P2025, mapped in errorHandler).
 *
 * Deleting a choice can leave its target scene unreachable or turn its origin
 * into a dead end; Rule 3 reports that when the author next tries to publish.
 */
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  await prisma.choice.delete({ where: { id } });
  res.status(204).end();
});

export default router;
