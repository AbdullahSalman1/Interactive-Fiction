/**
 * Routes for a single scene, mounted at /api/scenes (see src/app.js).
 *
 *   GET    /api/scenes/:id           read one scene and the choices leaving it
 *   PATCH  /api/scenes/:id           edit a scene's title, body or "is an ending" flag
 *   DELETE /api/scenes/:id           delete a scene
 *   POST   /api/scenes/:id/choices   create a choice leaving this scene (Rule 1)
 *
 * Scenes are CREATED through their story (POST /api/stories/:id/scenes), because
 * a scene cannot exist without a story.
 *
 * Errors are never sent from here directly: each route THROWS an HttpError and
 * Express 5 forwards it to errorHandler (src/errors.js). Prisma errors, such as
 * P2025 "record not found" on update/delete, are mapped there too.
 *
 * Owners: scene routes - Partner A; POST /:id/choices - Partner B.
 */
import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import { parseId, requireString, optionalString, optionalBoolean } from "../validation.js";

const router = Router();

/**
 * GET /api/scenes/:id
 * 200 -> the scene, with `choicesOut`: the choices leaving it, oldest first.
 *        Each choice carries `toScene: { id, title }` so the editor can show
 *        "Light a match -> A small flame" without one extra request per choice.
 * 400 -> the id is not a positive integer.
 * 404 -> no scene has this id.
 */
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);

  const scene = await prisma.scene.findUnique({
    where: { id },
    include: {
      choicesOut: {
        orderBy: { id: "asc" },
        // Only the target's id and title: its body text is not needed here.
        include: { toScene: { select: { id: true, title: true } } },
      },
    },
  });

  // findUnique returns null (it does not throw) when nothing matches.
  if (!scene) {
    throw new HttpError(404, `scene ${id} not found`);
  }
  res.json(scene);
});

/**
 * PATCH /api/scenes/:id     body: { title?, body?, isEnding? }
 * Partial update: only the fields present in the request change.
 *
 * `data` is built field by field on purpose. Passing req.body straight to
 * Prisma would let a client change any column, e.g. send { storyId: 5 } and
 * move the scene into another story.
 *
 * 200 -> the updated scene.
 * 400 -> a field is invalid (blank title, isEnding not a boolean...).
 * 404 -> no scene has this id (Prisma P2025, mapped in errorHandler).
 */
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  // A request without a JSON body leaves req.body undefined: treat it as "nothing sent".
  const input = req.body ?? {};

  // Each optional* helper returns undefined when the field was not sent,
  // the clean value when it is valid, and throws 400 when it is invalid.
  const data = {};
  const title = optionalString(input.title, "title");
  if (title !== undefined) data.title = title;

  // A scene's text may be blank while the author is still writing it.
  const body = optionalString(input.body, "body", { max: 5000, allowEmpty: true });
  if (body !== undefined) data.body = body;

  const isEnding = optionalBoolean(input.isEnding, "isEnding");
  if (isEnding !== undefined) data.isEnding = isEnding;

  const scene = await prisma.scene.update({ where: { id }, data });
  res.json(scene);
});

/**
 * DELETE /api/scenes/:id
 * 204 -> deleted. A 204 response has no body, so .end() and never .json().
 * 404 -> no scene has this id (Prisma P2025, mapped in errorHandler).
 *
 * What happens to related rows is decided by the onDelete rules in
 * prisma/schema.prisma, enforced by the database itself:
 *   - choices leaving this scene        -> deleted (Cascade)
 *   - choices pointing AT this scene    -> deleted (Cascade), so no choice is left
 *                                          pointing at a scene that no longer exists
 *   - a story using it as start scene   -> its startSceneId becomes null (SetNull);
 *                                          publishing then refuses the story until a
 *                                          new start is chosen
 * The deletion may leave other scenes unreachable or as dead ends; Rule 3 reports
 * that when the author next tries to publish.
 */
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  await prisma.scene.delete({ where: { id } });
  res.status(204).end();
});

/**
 * POST /api/scenes/:id/choices     body: { label, toSceneId }
 * Creates a choice (an arrow in the story graph) from scene :id to scene toSceneId.
 *
 * RULE 1 - a choice stays inside its story. The database cannot enforce this:
 * toSceneId may reference ANY existing scene, including one from another
 * story. So the API compares the two scenes' storyId and refuses a mismatch.
 *
 * 201 -> the new choice.
 * 400 -> invalid label or toSceneId, the target scene does not exist,
 *        or the target belongs to another story (Rule 1).
 * 404 -> the origin scene (:id in the URL) does not exist.
 *
 * Why 404 for one missing scene and 400 for the other? The origin is part of
 * the URL: the URL names something that does not exist -> 404 Not Found.
 * The target is part of the body: the URL is fine, the data sent is wrong -> 400.
 */
router.post("/:id/choices", async (req, res) => {
  const fromSceneId = parseId(req.params.id);
  const label = requireString(req.body?.label, "label");
  const toSceneId = parseId(req.body?.toSceneId, "toSceneId");

  // Both scenes are loaded: we need to know they exist AND which story each belongs to.
  const fromScene = await prisma.scene.findUnique({ where: { id: fromSceneId } });
  if (!fromScene) {
    throw new HttpError(404, `scene ${fromSceneId} not found`);
  }
  const toScene = await prisma.scene.findUnique({ where: { id: toSceneId } });
  if (!toScene) {
    throw new HttpError(400, `target scene ${toSceneId} not found`);
  }

  // RULE 1
  if (toScene.storyId !== fromScene.storyId) {
    throw new HttpError(400, "the target scene belongs to another story");
  }

  const choice = await prisma.choice.create({
    data: { label, fromSceneId, toSceneId },
  });
  res.status(201).json(choice);
});

export default router;
