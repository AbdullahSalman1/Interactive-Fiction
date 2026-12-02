// Page 2 - Story editor (story.html?id=3)     (owner: Partner A)
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el, getQueryParam } from "../ui.js";

const statusEl = document.querySelector("#status");
const root = document.querySelector("#story-editor");
const storyId = getQueryParam("id");          // a STRING, e.g. "3"

// STEP 9 - load the story (with its scenes) and draw the page
async function load() {
  // TODO 1: if (!storyId) { showError(statusEl, new Error("No story id in the address")); return; }
  // TODO 2: showLoading -> const story = await api(`/stories/${storyId}`) -> render(story) -> clearStatus
  //         catch -> showError
}

// STEP 9 - draw everything for one story
function render(story) {
  // TODO: root.replaceChildren(
  //         renderDetailsForm(story),     // title, summary, start scene, Save
  //         renderScenes(story),          // list of scenes + "new scene" form
  //         renderPublish(story),         // STEP 13
  //         renderDelete(story),          // delete the whole story
  //       );
}

// STEP 9 - <form> with: title <input>, summary <textarea>,
//          start scene <select> (one <option> per scene, value = scene.id,
//          selected when scene.id === story.startSceneId, plus a "— none —" option)
//          and a Save button.
function renderDetailsForm(story) {
  // TODO 1: build the form with el(...)
  //         give inputs a `name` ("title", "summary", "startSceneId") so you can read
  //         form.elements.title.value etc.
  // TODO 2: form "submit" -> preventDefault, disable button, showLoading("Saving…")
  //         const startSceneId = form.elements.startSceneId.value
  //            -> "" means none -> send null, otherwise Number(...)
  //         await api(`/stories/${story.id}`, { method: "PATCH", body: { title, summary, startSceneId } })
  //         then load() again; catch -> showError; finally re-enable the button
  // TODO 3: return the form
  return el("p", { textContent: "TODO: story details form" });
}

// STEP 9 - the scenes: one link per scene to scene.html?id=SCENE_ID
//          (mark the start scene and the endings, e.g. "★ start", "(ending)")
//          + a small form: title <input> + "Add scene" button
//            -> POST /stories/:id/scenes { title } -> load()
function renderScenes(story) {
  // TODO
  return el("p", { textContent: "TODO: scenes list + new scene form" });
}

// STEP 13 - Publish button + an area for the refusal details
function renderPublish(story) {
  // TODO 1: a <button> "Publish" (or "Published ✓" disabled if story.published)
  //         and an empty <div> for the result
  // TODO 2: click -> showLoading("Checking the story…")
  //         try   -> await api(`/stories/${story.id}/publish`, { method: "POST" }) -> load()
  //         catch -> if (err.status === 409 && err.details) show the details LEGIBLY:
  //                    "No start scene set."                 (details.missingStart)
  //                    "Unreachable: The attic (#9), …"      (details.unreachable)
  //                    "Dead ends: The cellar (#4), …"       (details.deadEnds)
  //                  as a list of <li>, each with a link to scene.html?id=...
  //                  else showError(statusEl, err)
  return el("p", { textContent: "TODO (Step 13): publish button" });
}

// STEP 9 - delete the story
// Note: confirm() works in a normal browser tab. Ask before deleting!
function renderDelete(story) {
  // TODO: a "Delete story" button
  //       click -> if (!confirm(`Delete "${story.title}"?`)) return;
  //                await api(`/stories/${story.id}`, { method: "DELETE" });   // 204 -> null
  //                location.href = "/";
  //       catch -> showError
  return el("p", { textContent: "TODO: delete button" });
}

load();
