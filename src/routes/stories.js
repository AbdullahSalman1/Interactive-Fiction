/**
 * Routes for stories, mounted at /api/stories (see src/app.js).
 *
 *   GET    /api/stories               list stories, filtered and paginated (home page)
 *   POST   /api/stories               create a story
 *   GET    /api/stories/:id           one story with its scenes (story editor)
 *   PATCH  /api/stories/:id           edit title, summary or start scene
 *   DELETE /api/stories/:id           delete a story and everything in it
 *   GET    /api/stories/:id/scenes    the scenes of one story
 *   POST   /api/stories/:id/scenes    add a scene to a story
 *   POST   /api/stories/:id/publish   publish, only if the story graph is valid (Rule 3)
 *
 * Scenes are created here, under their story, because a scene cannot exist
 * without one: the story comes from the URL, never from the request body.
 * Everything else about a scene lives in src/routes/scenes.js.
 *
 * Errors are thrown as HttpError and turned into responses by errorHandler
 * (src/errors.js), which also maps Prisma's P2025 "record not found" to 404.
 *
 * Owner: Partner A.
 */
import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import {
  parseId,
  parsePageParam,
  requireString,
  optionalString,
  optionalBoolean,
} from "../validation.js";
import { validateStoryGraph } from "../graph.js";

const router = Router();

/** Upper bound on ?perPage=, so one caller cannot request the whole table. */
const MAX_PER_PAGE = 50;

/**
 * GET /api/stories     ?q= &published=true|false &page= &perPage=
 * 200 -> { items, page, perPage, total }, newest first. `total` counts every
 *        match, not only this page, so the front end knows if there is a next one.
 *        Each story carries `_count.scenes`, computed by the database without
 *        loading the scenes themselves.
 * 400 -> page or perPage is not a positive integer, published is not true/false.
 */
router.get("/", async (req, res) => {
  const page = parsePageParam(req.query.page, "page", { fallback: 1 });
  const perPage = parsePageParam(req.query.perPage, "perPage", { fallback: 10, max: MAX_PER_PAGE });
  const q = optionalString(req.query.q, "q", { allowEmpty: true });

  const where = {};
  if (q) where.title = { contains: q };
  if (req.query.published !== undefined) {
    // Query values are strings: "false" is truthy, so compare the text itself.
    if (!["true", "false"].includes(req.query.published)) {
      throw new HttpError(400, "published must be true or false");
    }
    where.published = req.query.published === "true";
  }

  const [items, total] = await Promise.all([
    prisma.story.findMany({
      where,
      // id breaks ties, so a story never appears on two pages.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * perPage,
      take: perPage,
      include: { _count: { select: { scenes: true } } },
    }),
    prisma.story.count({ where }),
  ]);
  res.json({ items, page, perPage, total });
});

/**
 * POST /api/stories     body: { title, summary? }
 * A new story has no scenes and therefore no start scene yet (startSceneId is
 * null): the start is chosen later with PATCH, once scenes exist. This is the
 * "chicken-and-egg" cost of storing the start scene on Story (Option A).
 *
 * 201 -> the new story.
 * 400 -> missing or invalid title / summary.
 */
router.post("/", async (req, res) => {
  const title = requireString(req.body?.title, "title");
  const summary =
    optionalString(req.body?.summary, "summary", { max: 1000, allowEmpty: true }) ?? "";

  const story = await prisma.story.create({ data: { title, summary } });
  res.status(201).json(story);
});

/**
 * GET /api/stories/:id
 * 200 -> the story with its scenes (oldest first), everything the story
 *        editor needs in one request.
 * 400 -> the id is not a positive integer.
 * 404 -> no story has this id.
 */
router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  const story = await prisma.story.findUnique({
    where: { id },
    include: { scenes: { orderBy: { id: "asc" } } },
  });
  if (!story) throw new HttpError(404, "story not found");
  res.json(story);
});

/**
 * PATCH /api/stories/:id     body: { title?, summary?, startSceneId? }
 * Partial update: only the fields present in the request change.
 *
 * startSceneId:
 *   - null   -> removes the start scene
 *   - an id  -> must be a scene of THIS story. The schema only guarantees the
 *               scene exists; it cannot guarantee it belongs to the same story,
 *               so the API checks it. This check is the price of Option A.
 *
 * 200 -> the updated story.
 * 400 -> an invalid field, or a start scene from another story.
 * 404 -> no story has this id.
 */
router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);

  // Check the story first, so a missing story is reported as 404 even when
  // the request also contains a start scene to validate.
  const existing = await prisma.story.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "story not found");

  // A request without a JSON body leaves req.body undefined: treat it as "nothing sent".
  const input = req.body ?? {};

  // Only fields that were sent are copied into `data`, so a client cannot
  // change anything else (published, createdAt...).
  const data = {};

  const title = optionalString(input.title, "title");
  if (title !== undefined) data.title = title;

  const summary = optionalString(input.summary, "summary", { max: 1000, allowEmpty: true });
  if (summary !== undefined) data.summary = summary;

  if ("startSceneId" in input) {
    if (input.startSceneId === null) {
      data.startSceneId = null;
    } else {
      const sceneId = parseId(input.startSceneId, "startSceneId");
      const scene = await prisma.scene.findUnique({ where: { id: sceneId } });
      if (!scene || scene.storyId !== id) {
        throw new HttpError(400, "the start scene must belong to this story");
      }
      data.startSceneId = sceneId;
    }
  }

  const story = await prisma.story.update({ where: { id }, data });
  res.json(story);
});

/**
 * DELETE /api/stories/:id
 * The database removes the story's scenes too (onDelete: Cascade on
 * Scene -> Story), and with them every choice leaving or reaching those scenes.
 *
 * 204 -> deleted. A 204 response has no body, so .end() and never .json().
 * 404 -> no story has this id (Prisma P2025, mapped in errorHandler).
 */
router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  await prisma.story.delete({ where: { id } });
  res.status(204).end();
});

/**
 * GET /api/stories/:id/scenes
 * 200 -> the story's scenes, oldest first (used to fill the "leads to" list
 *        in the scene editor).
 * 404 -> no story has this id. Checked explicitly: without it, a missing story
 *        would answer an empty list and hide the mistake.
 */
router.get("/:id/scenes", async (req, res) => {
  const id = parseId(req.params.id);
  const story = await prisma.story.findUnique({ where: { id } });
  if (!story) throw new HttpError(404, "story not found");

  const scenes = await prisma.scene.findMany({
    where: { storyId: id },
    orderBy: { id: "asc" },
  });
  res.json(scenes);
});

/**
 * POST /api/stories/:id/scenes     body: { title, body?, isEnding? }
 * The story id comes from the URL, never from the body, so a client cannot
 * create a scene in a different story than the one it is editing.
 *
 * 201 -> the new scene.
 * 400 -> invalid title, body or isEnding.
 * 404 -> no story has this id.
 */
router.post("/:id/scenes", async (req, res) => {
  const storyId = parseId(req.params.id);
  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) throw new HttpError(404, "story not found");

  const title = requireString(req.body?.title, "title");
  // A scene's text may stay blank while the author is still writing it.
  const body = optionalString(req.body?.body, "body", { max: 5000, allowEmpty: true }) ?? "";
  // optionalBoolean, not Boolean(): Boolean("false") is true in JavaScript.
  const isEnding = optionalBoolean(req.body?.isEnding, "isEnding") ?? false;

  const scene = await prisma.scene.create({ data: { title, body, isEnding, storyId } });
  res.status(201).json(scene);
});

/**
 * POST /api/stories/:id/publish
 * RULE 3 - a story cannot be published broken. The story must have a start
 * scene, every scene must be reachable from it, and every scene must have a
 * choice or be an ending. The checking itself lives in src/graph.js; this
 * route only loads the data and turns the result into a response.
 *
 * 200 -> the story, now published.
 * 404 -> no story has this id.
 * 409 -> the graph is broken. The body names the offending scenes:
 *        { "error": "this story cannot be published",
 *          "details": { "missingStart"?: true, "unreachable": [...], "deadEnds": [...] } }
 *        409 Conflict, not 400: the request is well-formed, but the story's
 *        current state does not allow it.
 */
router.post("/:id/publish", async (req, res) => {
  const id = parseId(req.params.id);

  // One query loads the story, all its scenes, and the choices leaving each scene.
  const story = await prisma.story.findUnique({
    where: { id },
    include: { scenes: { include: { choicesOut: true } } },
  });
  if (!story) throw new HttpError(404, "story not found");

  // Flatten the nested result into the plain lists validateStoryGraph expects.
  const scenes = story.scenes.map((s) => ({ id: s.id, title: s.title, isEnding: s.isEnding }));
  const choices = story.scenes.flatMap((s) => s.choicesOut);

  const result = validateStoryGraph({ startSceneId: story.startSceneId, scenes, choices });
  if (!result.ok) {
    throw new HttpError(409, "this story cannot be published", result.details);
  }

  const updated = await prisma.story.update({ where: { id }, data: { published: true } });
  res.json(updated);
});

export default router;
