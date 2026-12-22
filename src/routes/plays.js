/**
 * Routes for playing a story, mounted at /api/plays (see src/app.js).
 *
 *   POST /api/plays               start a playthrough on the story's start scene
 *   GET  /api/plays/:id           the current scene and the choices available
 *   POST /api/plays/:id/choices   pick a choice and advance (Rule 2)
 *
 * THE SERVER OWNS THE GAME STATE. The browser only sends a choiceId, never
 * "which scene I am on": the current scene is always read from the database.
 *
 * Owner: Partner B.
 */
import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import { parseId } from "../validation.js";

const router = Router();

/**
 * What the player screen needs for one playthrough. All three routes answer
 * with it, so the front end has a single shape to draw.
 * Throws 404 when the playthrough does not exist.
 */
async function playState(playId) {
  const play = await prisma.playthrough.findUnique({
    where: { id: playId },
    include: {
      currentScene: { include: { choicesOut: { orderBy: { id: "asc" } } } },
    },
  });
  if (!play) throw new HttpError(404, `playthrough ${playId} not found`);

  const { id, title, body, isEnding, choicesOut } = play.currentScene;
  return {
    id: play.id,
    storyId: play.storyId,
    scene: { id, title, body, isEnding },
    // toSceneId is left out: the player should not see where a choice leads.
    choices: choicesOut.map((choice) => ({ id: choice.id, label: choice.label })),
  };
}

/**
 * POST /api/plays     body: { storyId }
 * 201 -> a new playthrough, on the story's start scene.
 * 400 -> storyId is missing or not a positive integer.
 * 404 -> no story has this id.
 * 409 -> the story exists but has no start scene yet.
 *
 * Unpublished stories can be played too, so an author can try a draft.
 */
router.post("/", async (req, res) => {
  const storyId = parseId(req.body?.storyId, "storyId");

  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) throw new HttpError(404, `story ${storyId} not found`);
  if (story.startSceneId === null) {
    throw new HttpError(409, "this story has no start scene yet");
  }

  const play = await prisma.playthrough.create({
    data: { storyId, currentSceneId: story.startSceneId },
  });
  res.status(201).json(await playState(play.id));
});

/**
 * GET /api/plays/:id
 * 200 -> the current scene and its choices.
 * 400 -> the id is not a positive integer.
 * 404 -> no playthrough has this id.
 */
router.get("/:id", async (req, res) => {
  res.json(await playState(parseId(req.params.id)));
});

/**
 * POST /api/plays/:id/choices     body: { choiceId }
 *
 * RULE 2 - a move must be legal: the choice must leave the scene the player is
 * currently on. This also refuses a choice from another story, because its
 * fromSceneId can never be a scene of this one.
 *
 * 200 -> the player moved; the new scene and its choices.
 * 400 -> choiceId is missing or not a positive integer.
 * 404 -> the playthrough or the choice does not exist.
 * 409 -> the choice does not leave the current scene. The player does not move.
 */
router.post("/:id/choices", async (req, res) => {
  const playId = parseId(req.params.id);
  const choiceId = parseId(req.body?.choiceId, "choiceId");

  const play = await prisma.playthrough.findUnique({ where: { id: playId } });
  if (!play) throw new HttpError(404, `playthrough ${playId} not found`);

  const choice = await prisma.choice.findUnique({ where: { id: choiceId } });
  if (!choice) throw new HttpError(404, `choice ${choiceId} not found`);

  // RULE 2. The check is the `where` itself: the row is only updated if the
  // player is still on the scene the choice leaves from. Checking and moving in
  // one query means two clicks sent at the same time cannot both succeed.
  const { count } = await prisma.playthrough.updateMany({
    where: { id: playId, currentSceneId: choice.fromSceneId },
    data: { currentSceneId: choice.toSceneId },
  });
  if (count === 0) {
    throw new HttpError(409, "this choice is not available from your current scene");
  }

  res.json(await playState(playId));
});

export default router;
