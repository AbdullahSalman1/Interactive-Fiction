/**
 * Page 4 - Player, opened as /play.html?story=3
 *
 * Flow:
 *   start()   POST /api/plays { storyId }            -> the server creates a playthrough
 *                                                       on the story's start scene
 *   render()  draws the current scene + one button per choice
 *   choose()  POST /api/plays/:id/choices { choiceId } -> the server moves the player
 *                                                       and returns the new scene
 *
 * THE SERVER OWNS THE GAME STATE (Rule 2). The browser never says "I am on scene X";
 * it only sends which choice was clicked. The server reads the current scene from
 * the database and refuses (409) a choice that does not leave it. So editing this
 * file or the request in the dev tools cannot teleport a player to another scene.
 *
 * Every answer from the server has the same shape (built by playState in plays.js):
 *   { id, storyId, scene: { id, title, body, isEnding }, choices: [{ id, label }] }
 *
 * The look (dark theme, typewriter, keys 1-3, path trail) comes on the polish day,
 * see the mockup: https://claude.ai/artifact/ChyjBCerGNgR5yHNmgpwWu
 */
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el, getQueryParam } from "../ui.js";

const statusEl = document.querySelector("#status");
const root = document.querySelector("#player");
const storyId = getQueryParam("story"); // a STRING like "3", or null

let playId = null; // set by start(); needed by every choose() request

/** Starts a new playthrough. Opening the page again starts a fresh one. */
async function start() {
  if (!storyId) {
    showError(statusEl, "No story id in the address (expected play.html?story=...)");
    return;
  }
  showLoading(statusEl, "Opening the story…");
  try {
    // Number(): the query string gives "3", the API expects 3.
    const state = await api("/plays", { method: "POST", body: { storyId: Number(storyId) } });
    playId = state.id;
    render(state);
    clearStatus(statusEl);
  } catch (err) {
    showError(statusEl, err); // e.g. 409 "this story has no start scene yet", 404 story not found
  }
}

/** Draws one scene. Called after start() and after every choice. */
function render(state) {
  const title = el("h1", { textContent: state.scene.title });
  const body = el("p", { textContent: state.scene.body }); // textContent: the writer's text is never run as HTML

  // No choice to click: the story is over. A published story only stops on an
  // ending (Rule 3 forbids dead ends), but an unpublished one may still have one.
  if (state.scene.isEnding || state.choices.length === 0) {
    root.replaceChildren(
      title,
      body,
      el("p", { textContent: state.scene.isEnding ? "THE END" : "Dead end: this scene has no choice yet." }),
      el("a", { href: `/play.html?story=${state.storyId}`, textContent: "Play again" }),
      " · ",
      el("a", { href: "/", textContent: "Back to the stories" }),
    );
    return;
  }

  // One button per choice. Each click handler remembers its own choice.id.
  const buttons = state.choices.map((choice) => {
    const btn = el("button", { type: "button", textContent: choice.label });
    btn.addEventListener("click", () => choose(choice.id));
    return btn;
  });

  root.replaceChildren(title, body, ...buttons);
}

/** The player clicked a choice: ask the server to move, then draw the new scene. */
async function choose(choiceId) {
  // Disable every button: a double click would send the same choice twice, and
  // the second one would be refused (409) because the player has already moved.
  const buttons = root.querySelectorAll("button");
  buttons.forEach((btn) => (btn.disabled = true));
  showLoading(statusEl, "…");
  try {
    // Only the choiceId is sent, never the current scene (see Rule 2 above).
    const state = await api(`/plays/${playId}/choices`, { method: "POST", body: { choiceId } });
    render(state);
    clearStatus(statusEl);
  } catch (err) {
    // e.g. 409 "this choice is not available from your current scene"
    showError(statusEl, err);
    buttons.forEach((btn) => (btn.disabled = false)); // let the player try again
  }
}

start();
