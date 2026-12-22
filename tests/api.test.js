// INTEGRATION tests over real HTTP.     Run: npm test
//
// The app is started on a random free port (listen(0)) and called with fetch,
// exactly like the browser does. Tests create their OWN story, so they don't
// depend on the seed, and delete it at the end.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";

let server;
let base;
const storyIds = []; // every story the tests create, deleted in after()

before(() => {
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  // Cascade removes their scenes, choices and playthroughs too.
  await prisma.story.deleteMany({ where: { id: { in: storyIds } } });
  server.close();
  await prisma.$disconnect();
});

// Small helper: call the API and get { status, body } back.
async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// Helpers: create what a test needs through the API itself.
async function createStory(title) {
  const { status, body } = await call("POST", "/stories", { title });
  assert.equal(status, 201);
  storyIds.push(body.id);
  return body;
}

async function createScene(story, title, isEnding = false) {
  const { status, body } = await call("POST", `/stories/${story.id}/scenes`, { title, isEnding });
  assert.equal(status, 201);
  return body;
}

async function createChoice(from, to, label = "Go") {
  const { status, body } = await call("POST", `/scenes/${from.id}/choices`, { label, toSceneId: to.id });
  assert.equal(status, 201);
  return body;
}

// A valid story: s1 -> s2 -> s3 (ending), starting on s1.
async function createLinearStory() {
  const story = await createStory("Test: linear");
  const s1 = await createScene(story, "One");
  const s2 = await createScene(story, "Two");
  const s3 = await createScene(story, "Three", true);
  const c12 = await createChoice(s1, s2);
  const c23 = await createChoice(s2, s3);
  await call("PATCH", `/stories/${story.id}`, { startSceneId: s1.id });
  return { story, s1, s2, s3, c12, c23 };
}

test("GET /api/health answers 200", async () => {
  const { status, body } = await call("GET", "/health");
  assert.equal(status, 200);
  assert.deepEqual(body, { ok: true });
});

test("an unknown route answers 404", async () => {
  const { status } = await call("GET", "/does-not-exist");
  assert.equal(status, 404);
});

test("POST /api/stories without a title answers 400", async () => {
  const { status, body } = await call("POST", "/stories", { title: "   " });
  assert.equal(status, 400);
  assert.equal(body.error, "title is required");
});

test("GET /api/stories/999999 answers 404", async () => {
  const { status } = await call("GET", "/stories/999999");
  assert.equal(status, 404);
});

test("DELETE a story answers 204 with no body", async () => {
  const story = await createStory("Test: to delete");
  const { status, body } = await call("DELETE", `/stories/${story.id}`);
  assert.equal(status, 204);
  assert.equal(body, null);
  assert.equal((await call("GET", `/stories/${story.id}`)).status, 404);
});

test("RULE 1: a choice to a scene of another story answers 400", async () => {
  const a1 = await createScene(await createStory("Test: A"), "a1");
  const b1 = await createScene(await createStory("Test: B"), "b1");
  const { status } = await call("POST", `/scenes/${a1.id}/choices`, { label: "x", toSceneId: b1.id });
  assert.equal(status, 400);
  // Nothing was saved.
  assert.deepEqual((await call("GET", `/scenes/${a1.id}`)).body.choicesOut, []);
});

test("a legal playthrough goes from the start scene to the ending", async () => {
  const { story, s1, s2, s3, c12, c23 } = await createLinearStory();

  const start = await call("POST", "/plays", { storyId: story.id });
  assert.equal(start.status, 201);
  assert.equal(start.body.scene.id, s1.id);
  assert.deepEqual(start.body.choices, [{ id: c12.id, label: "Go" }]);

  const second = await call("POST", `/plays/${start.body.id}/choices`, { choiceId: c12.id });
  assert.equal(second.status, 200);
  assert.equal(second.body.scene.id, s2.id);

  const end = await call("POST", `/plays/${start.body.id}/choices`, { choiceId: c23.id });
  assert.equal(end.body.scene.id, s3.id);
  assert.equal(end.body.scene.isEnding, true);
});

test("RULE 2: an illegal move answers 409 and the player does not move", async () => {
  const { story, s1, c23 } = await createLinearStory();
  const other = await createLinearStory();
  const { body: play } = await call("POST", "/plays", { storyId: story.id });

  // c23 leaves scene 2, but the player is on scene 1. other.c12 is another story's choice.
  for (const choiceId of [c23.id, other.c12.id]) {
    const { status } = await call("POST", `/plays/${play.id}/choices`, { choiceId });
    assert.equal(status, 409);
    assert.equal((await call("GET", `/plays/${play.id}`)).body.scene.id, s1.id);
  }
});

test("RULE 2: the same choice sent twice at once only moves the player once", async () => {
  const { story, s2, c12 } = await createLinearStory();
  const { body: play } = await call("POST", "/plays", { storyId: story.id });
  const move = () => call("POST", `/plays/${play.id}/choices`, { choiceId: c12.id });

  const answers = await Promise.all([move(), move()]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409]);
  assert.equal((await call("GET", `/plays/${play.id}`)).body.scene.id, s2.id);
});

test("starting a play: 400 without storyId, 404 unknown story, 409 without a start scene", async () => {
  const story = await createStory("Test: no start");
  assert.equal((await call("POST", "/plays", {})).status, 400);
  assert.equal((await call("POST", "/plays", { storyId: 999999 })).status, 404);
  assert.equal((await call("POST", "/plays", { storyId: story.id })).status, 409);
});

test("deleting a scene removes the choices pointing at it, without a 500", async () => {
  const { s1, s2 } = await createLinearStory();
  assert.equal((await call("DELETE", `/scenes/${s2.id}`)).status, 204);
  assert.deepEqual((await call("GET", `/scenes/${s1.id}`)).body.choicesOut, []);
});

test("RULE 3: a broken story is refused with details, then published once fixed", async () => {
  const { story, s1 } = await createLinearStory();
  const attic = await createScene(story, "The attic"); // no way in, no way out
  const named = [{ id: attic.id, title: "The attic" }];

  const refused = await call("POST", `/stories/${story.id}/publish`);
  assert.equal(refused.status, 409);
  assert.deepEqual(refused.body.details, { unreachable: named, deadEnds: named });
  assert.equal((await call("GET", `/stories/${story.id}`)).body.published, false);

  await createChoice(s1, attic);
  await call("PATCH", `/scenes/${attic.id}`, { isEnding: true });
  const accepted = await call("POST", `/stories/${story.id}/publish`);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.published, true);
});

test("GET /api/stories is paginated and filtered, with a maximum perPage", async () => {
  const tag = `paging-${Date.now()}`; // unique, so other stories don't interfere
  const ids = [];
  for (const n of [1, 2, 3]) ids.push((await createStory(`${tag} ${n}`)).id);

  const first = await call("GET", `/stories?q=${tag}&perPage=2`);
  assert.equal(first.status, 200);
  assert.equal(first.body.total, 3);
  assert.deepEqual(first.body.items.map((s) => s.id), [ids[2], ids[1]]); // newest first

  const second = await call("GET", `/stories?q=${tag}&perPage=2&page=2`);
  assert.deepEqual(second.body.items.map((s) => s.id), [ids[0]]);

  assert.equal((await call("GET", `/stories?q=${tag}&published=true`)).body.total, 0);
  assert.equal((await call("GET", "/stories?perPage=100000")).body.perPage, 50);
  assert.equal((await call("GET", "/stories?page=abc")).status, 400);
  assert.equal((await call("GET", "/stories?published=maybe")).status, 400);
});
