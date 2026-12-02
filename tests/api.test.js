// INTEGRATION tests over real HTTP.     Run: npm test
// STEP 15: remove `{ todo: ... }` from each test and fill in the body.
//
// The app is started on a random free port (listen(0)) and called with fetch,
// exactly like the browser does. Tests create their OWN story, so they don't
// depend on the seed.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";

let server;
let base;

before(() => {
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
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

test("GET /api/health answers 200", async () => {
  const { status, body } = await call("GET", "/health");
  assert.equal(status, 200);
  assert.deepEqual(body, { ok: true });
});

test("an unknown route answers 404", async () => {
  const { status } = await call("GET", "/does-not-exist");
  assert.equal(status, 404);
});

test("GET /api/stories answers 200 and an array", { todo: "STEP 6" }, async () => {
  // const { status, body } = await call("GET", "/stories");
  // assert.equal(status, 200); assert.ok(Array.isArray(body));   (or body.items after STEP 14)
});

test("POST /api/stories without a title answers 400", { todo: "STEP 6" }, async () => {
  // call("POST", "/stories", { title: "   " }) -> 400
});

test("GET /api/stories/999999 answers 404", { todo: "STEP 7 + 12" }, async () => {});

test("DELETE a story answers 204 with no body", { todo: "STEP 7" }, async () => {
  // create one, delete it, check status 204 and body === null
});

test("RULE 1: a choice to a scene of another story answers 400", { todo: "STEP 10" }, async () => {
  // create story A with scene a1, story B with scene b1
  // call("POST", `/scenes/${a1.id}/choices`, { label: "x", toSceneId: b1.id }) -> 400
});

test("RULE 2: an illegal move answers 409 and the player does not move", { todo: "STEP 11" }, async () => {
  // create a story: s1 -> s2 -> s3, set start = s1, start a play (player on s1)
  // send the choice s2->s3 (it does NOT leave s1) -> 409
  // GET /plays/:id -> scene.id is STILL s1
});

test("RULE 3: publishing a broken story answers 409 with details", { todo: "STEP 13" }, async () => {
  // create a story with a start scene and one unreachable scene
  // POST /stories/:id/publish -> 409, body.details.unreachable contains that scene
});
