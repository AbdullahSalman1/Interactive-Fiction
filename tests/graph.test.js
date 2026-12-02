// UNIT tests for src/graph.js - no server, no database.     (owner: Partner A)
// Run: npm test
// STEP 13: when validateStoryGraph is written, remove `{ todo: ... }` from each
// test and fill in the body.
import { test } from "node:test";
import assert from "node:assert/strict";
// import { validateStoryGraph } from "../src/graph.js";   // <- uncomment in STEP 13

// A small valid story to reuse:  1 -> 2 -> 3 (ending)
const scenes = [
  { id: 1, title: "Start", isEnding: false },
  { id: 2, title: "Middle", isEnding: false },
  { id: 3, title: "End", isEnding: true },
];
const choices = [
  { id: 10, fromSceneId: 1, toSceneId: 2 },
  { id: 11, fromSceneId: 2, toSceneId: 3 },
];

test("a valid story passes", { todo: "STEP 13" }, () => {
  // const result = validateStoryGraph({ startSceneId: 1, scenes, choices });
  // assert.deepEqual(result, { ok: true });
});

test("a scene nobody can reach is reported", { todo: "STEP 13" }, () => {
  // add scene { id: 4, title: "The attic", isEnding: true } with NO choice leading to it
  // -> result.ok === false
  // -> result.details.unreachable deepEquals [{ id: 4, title: "The attic" }]
});

test("a dead end is reported", { todo: "STEP 13" }, () => {
  // make scene 3 NOT an ending (isEnding: false) -> it has no choice -> dead end
  // -> result.details.deadEnds deepEquals [{ id: 3, title: "End" }]
});

test("a story without a start scene is refused", { todo: "STEP 13" }, () => {
  // startSceneId: null -> result.ok === false and result.details.missingStart === true
});

// keep these two names used until STEP 13 so the linter stays quiet
void assert; void scenes; void choices;
