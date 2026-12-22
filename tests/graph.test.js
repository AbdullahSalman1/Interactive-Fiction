// UNIT tests for src/graph.js - no server, no database.     Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateStoryGraph } from "../src/graph.js";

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

test("a valid story passes", () => {
  assert.deepEqual(validateStoryGraph({ startSceneId: 1, scenes, choices }), { ok: true });
});

test("a scene nobody can reach is reported", () => {
  const attic = { id: 4, title: "The attic", isEnding: true };
  const result = validateStoryGraph({ startSceneId: 1, scenes: [...scenes, attic], choices });
  assert.equal(result.ok, false);
  assert.deepEqual(result.details, { unreachable: [{ id: 4, title: "The attic" }], deadEnds: [] });
});

test("a dead end is reported", () => {
  const noEnding = scenes.map((scene) => ({ ...scene, isEnding: false }));
  const result = validateStoryGraph({ startSceneId: 1, scenes: noEnding, choices });
  assert.equal(result.ok, false);
  assert.deepEqual(result.details, { unreachable: [], deadEnds: [{ id: 3, title: "End" }] });
});

test("a story without a start scene is refused", () => {
  const result = validateStoryGraph({ startSceneId: null, scenes, choices });
  assert.equal(result.ok, false);
  assert.equal(result.details.missingStart, true);
});

test("a loop does not trap the walk", () => {
  const goBack = { id: 12, fromSceneId: 2, toSceneId: 1 };
  const result = validateStoryGraph({ startSceneId: 1, scenes, choices: [...choices, goBack] });
  assert.deepEqual(result, { ok: true });
});
