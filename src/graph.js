/**
 * Story graph validation (Rule 3: "a story cannot be published broken").
 *
 * A story is a graph: scenes are the nodes, choices are the arrows between
 * them. Before a story can be published, its graph must hold together:
 *
 *   1. a start scene is set (and belongs to this story);
 *   2. every scene can be reached from the start by following choices;
 *   3. every scene either has at least one choice or is marked as an ending
 *      (otherwise the player gets stuck: a "dead end").
 *
 * This is a pure function: it does not touch the database or Express. The
 * publish route loads the data and passes it in, which keeps this logic easy
 * to unit-test (see tests/graph.test.js).
 *
 * @param {object}      input
 * @param {number|null} input.startSceneId  Scene the player begins on, or null if none is set.
 * @param {Array<{id: number, title: string, isEnding: boolean}>} input.scenes   All scenes of the story.
 * @param {Array<{fromSceneId: number, toSceneId: number}>}       input.choices  All choices of the story.
 *
 * @returns {{ok: true} | {ok: false, details: {
 *   missingStart?: true,
 *   unreachable: Array<{id: number, title: string}>,
 *   deadEnds:    Array<{id: number, title: string}>
 * }}}
 *   `details` lists the offending scenes by id and title, so the editor can
 *   tell the author exactly what to fix.
 *
 * Cost: every scene is queued at most once and every choice is read once,
 * so the check runs in O(scenes + choices) time. A 200-scene story takes a
 * few hundred steps.
 */
export function validateStoryGraph({ startSceneId, scenes, choices }) {
  // Adjacency list: for each scene id, the ids of the scenes its choices lead to.
  // Every scene gets an entry (possibly empty) so later lookups never return undefined.
  const next = new Map(scenes.map((scene) => [scene.id, []]));
  for (const choice of choices) {
    // `?.` ignores a choice whose origin is not one of this story's scenes.
    next.get(choice.fromSceneId)?.push(choice.toSceneId);
  }

  // Dead ends: no choice leaves the scene, yet it is not an ending,
  // so a player who arrives there is stuck.
  const deadEnds = scenes
    .filter((scene) => next.get(scene.id).length === 0 && !scene.isEnding)
    .map(toSummary);

  // Without a valid start there is nothing to walk from. A start id that is
  // not among this story's scenes counts as missing too.
  if (startSceneId == null || !next.has(startSceneId)) {
    return { ok: false, details: { missingStart: true, unreachable: [], deadEnds } };
  }

  // Breadth-first search from the start scene.
  // `visited` holds every scene found so far; `queue` holds the scenes still
  // to explore. A scene is marked as visited when it is queued, so each scene
  // is explored once even when choices form loops ("Go back" choices).
  const visited = new Set([startSceneId]);
  const queue = [startSceneId];
  // Read the queue with a moving index instead of queue.shift(), which would
  // re-index the whole array on every call.
  for (let i = 0; i < queue.length; i++) {
    for (const target of next.get(queue[i]) ?? []) {
      if (!visited.has(target)) {
        visited.add(target);
        queue.push(target);
      }
    }
  }

  // Any scene the walk never reached cannot be played.
  const unreachable = scenes.filter((scene) => !visited.has(scene.id)).map(toSummary);

  if (unreachable.length === 0 && deadEnds.length === 0) {
    return { ok: true };
  }
  return { ok: false, details: { unreachable, deadEnds } };
}

/** Keeps only what an error message needs to name a scene. */
function toSummary(scene) {
  return { id: scene.id, title: scene.title };
}
