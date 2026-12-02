// /api/plays     (owner: Partner B)
// THE SERVER OWNS THE GAME STATE. The browser only ever sends a choiceId,
// never "which scene I am on". The current scene is read from the DATABASE.
//
// BEFORE these routes: STEP 11 - add the Playthrough model to schema.prisma
// (see the TODO at the bottom of that file) and run `npm run db:migrate`
// (name it: add-playthrough). Until then, prisma.playthrough does not exist.
import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import { parseId } from "../validation.js";

const router = Router();

// Helper: the answer the player screen needs, for one playthrough.
// Used by all three routes, so the answer always has the same shape.
async function playState(playId) {
  // TODO 1: const play = await prisma.playthrough.findUnique({
  //           where: { id: playId },
  //           include: {
  //             currentScene: { include: { choicesOut: { orderBy: { id: "asc" } } } },
  //           },
  //         });
  // TODO 2: if (!play) throw new HttpError(404, "playthrough not found");
  // TODO 3: return {
  //           id: play.id,
  //           storyId: play.storyId,
  //           scene: { id, title, body, isEnding } of play.currentScene,
  //           choices: play.currentScene.choicesOut.map(c => ({ id: c.id, label: c.label })),
  //         };
  //         (do NOT send toSceneId to the browser - the player doesn't need it)
  throw new HttpError(501, "TODO: playState");
}

// ---------------------------------------------------------------------------
// STEP 11   POST /api/plays   { storyId }   -> 201 a playthrough on the START scene
// ---------------------------------------------------------------------------
router.post("/", async (req, res) => {
  // TODO 1: const storyId = parseId(req.body?.storyId, "storyId");
  // TODO 2: const story = await prisma.story.findUnique({ where: { id: storyId } });
  //         404 if missing
  // TODO 3: if (story.startSceneId === null)
  //           throw new HttpError(409, "this story has no start scene yet");
  // TODO 4: const play = await prisma.playthrough.create({
  //           data: { storyId, currentSceneId: story.startSceneId },
  //         });
  // TODO 5: res.status(201).json(await playState(play.id));
  throw new HttpError(501, "TODO: POST /api/plays");
});

// ---------------------------------------------------------------------------
// STEP 11   GET /api/plays/:id   -> 200 the current scene and its choices
// ---------------------------------------------------------------------------
router.get("/:id", async (req, res) => {
  // TODO: res.json(await playState(parseId(req.params.id)));
  throw new HttpError(501, "TODO: GET /api/plays/:id");
});

// ---------------------------------------------------------------------------
// STEP 11   POST /api/plays/:id/choices   { choiceId }   -> 200 or 409   (RULE 2)
// ---------------------------------------------------------------------------
router.post("/:id/choices", async (req, res) => {
  // TODO 1: const playId = parseId(req.params.id);
  // TODO 2: const choiceId = parseId(req.body?.choiceId, "choiceId");
  // TODO 3: const play = await prisma.playthrough.findUnique({ where: { id: playId } });   404 if missing
  // TODO 4: const choice = await prisma.choice.findUnique({ where: { id: choiceId } });   404 if missing
  // TODO 5: RULE 2 - the move must leave the scene the player is ON (from the DATABASE):
  //           if (choice.fromSceneId !== play.currentSceneId)
  //             throw new HttpError(409, "this choice is not available from your current scene");
  //         (this one check also refuses a choice from another story: its fromSceneId
  //          can never equal a scene of this story)
  // TODO 6: await prisma.playthrough.update({
  //           where: { id: playId },
  //           data: { currentSceneId: choice.toSceneId },
  //         });
  // TODO 7: res.json(await playState(playId));
  throw new HttpError(501, "TODO: POST /api/plays/:id/choices");
});

export default router;
