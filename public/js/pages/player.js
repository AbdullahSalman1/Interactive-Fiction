// Page 4 - Player (play.html?story=3)     (owner: Partner B)
// NEVER send the current scene to the server. Only the choiceId.
// The look (dark theme, typewriter, keys 1-3, path trail) comes on the polish day,
// see the mockup: https://claude.ai/artifact/ChyjBCerGNgR5yHNmgpwWu
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el, getQueryParam } from "../ui.js";

const statusEl = document.querySelector("#status");
const root = document.querySelector("#player");
const storyId = getQueryParam("story");

let playId = null;      // the playthrough id the server gives us

// STEP 11 - start a new playthrough
async function start() {
  // TODO 1: if (!storyId) -> showError + return
  // TODO 2: showLoading("Opening the story…")
  // TODO 3: const state = await api("/plays", { method: "POST", body: { storyId: Number(storyId) } });
  //         playId = state.id;
  //         render(state); clearStatus
  //         catch -> showError   (e.g. "this story has no start scene yet")
}

// STEP 11 - draw one scene: title, body, one button per choice
function render(state) {
  // TODO 1: const title = el("h1", { textContent: state.scene.title });
  //         const body  = el("p",  { textContent: state.scene.body });
  // TODO 2: if (state.scene.isEnding || state.choices.length === 0):
  //           root.replaceChildren(title, body, el("p", { textContent: "THE END" }),
  //                                el("a", { href: "/", textContent: "Back to the stories" }));
  //           return;
  // TODO 3: const buttons = state.choices.map(choice => {
  //           const btn = el("button", { type: "button", textContent: choice.label });
  //           btn.addEventListener("click", () => choose(choice.id));
  //           return btn;
  //         });
  //         root.replaceChildren(title, body, ...buttons);
}

// STEP 11 - the player clicked a choice
async function choose(choiceId) {
  // TODO 1: disable ALL buttons in root (root.querySelectorAll("button")) - no double click
  // TODO 2: showLoading("…")
  // TODO 3: const state = await api(`/plays/${playId}/choices`, { method: "POST", body: { choiceId } });
  //         render(state); clearStatus
  //         catch -> showError, and re-enable the buttons
}

start();
