// Page 3 - Scene editor (scene.html?id=12)
//   scene fields: Partner A (STEP 9)      choices: Partner B (STEP 10)
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el, getQueryParam } from "../ui.js";

const statusEl = document.querySelector("#status");
const root = document.querySelector("#scene-editor");
const backLink = document.querySelector("#back-link");
const sceneId = getQueryParam("id");

// STEP 9 - load the scene, and the other scenes of its story (for the choice <select>)
async function load() {
  // TODO 1: if (!sceneId) -> showError + return
  // TODO 2: showLoading
  // TODO 3: const scene = await api(`/scenes/${sceneId}`);
  //         const storyScenes = await api(`/stories/${scene.storyId}/scenes`);
  // TODO 4: backLink.href = `/story.html?id=${scene.storyId}`;
  // TODO 5: root.replaceChildren(renderSceneForm(scene), renderChoices(scene, storyScenes));
  //         clearStatus;   catch -> showError
}

// STEP 9 (Partner A) - title <input>, body <textarea>, "This is an ending" checkbox,
//                       Save button, Delete scene button
function renderSceneForm(scene) {
  // TODO 1: build the form (name="title", name="body", name="isEnding" type="checkbox")
  // TODO 2: submit -> PATCH /scenes/:id { title, body, isEnding: form.elements.isEnding.checked }
  //                -> load(); catch -> showError
  // TODO 3: Delete button -> confirm() -> DELETE /scenes/:id
  //                -> location.href = `/story.html?id=${scene.storyId}`
  return el("p", { textContent: "TODO (Step 9): scene form" });
}

// STEP 10 (Partner B) - the choices leaving this scene + a form to add one
function renderChoices(scene, storyScenes) {
  // TODO 1: a list: for each c of scene.choicesOut ->
  //           "c.label → c.toScene.title"  + a Delete button
  //           (Delete -> DELETE /choices/:id -> load())
  // TODO 2: a form: label <input name="label"> + <select name="toSceneId">
  //           (one <option> per scene of storyScenes, value = scene.id, text = scene.title)
  //           + "Add choice" button
  // TODO 3: submit -> POST /scenes/:id/choices { label, toSceneId: Number(...) } -> load()
  //           catch -> showError  (a 400 from RULE 1 must show its message)
  return el("p", { textContent: "TODO (Step 10): choices" });
}

load();
