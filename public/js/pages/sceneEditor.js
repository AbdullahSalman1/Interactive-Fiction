/**
 * Page 3 - Scene editor, opened as /scene.html?id=12
 *
 * Top half    (renderSceneForm): edit the scene's title, body and "ending" flag,
 *                                or delete the scene.
 * Bottom half (renderChoices):   the choices leaving this scene (the arrows of
 *                                the story graph), and a form to add one.
 *
 * After every change the page calls load() again and redraws everything from
 * fresh server data. Simpler and safer than patching the screen by hand: what
 * you see is always what is stored in the database.
 */
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el, getQueryParam } from "../ui.js";

const statusEl = document.querySelector("#status");
const root = document.querySelector("#scene-editor");
const backLink = document.querySelector("#back-link");
const sceneId = getQueryParam("id"); // a string like "12", or null

/**
 * Fetches the scene, then all scenes of its story, and draws the page.
 * Two requests in sequence: the second needs scene.storyId from the first.
 * storyScenes fills the "Leads to" dropdown, so the writer can only pick
 * scenes of the same story (the server still checks it: Rule 1).
 */
async function load() {
  if (!sceneId) {
    showError(statusEl, "Missing scene id in the address (expected scene.html?id=...)");
    return;
  }
  showLoading(statusEl);
  try {
    const scene = await api(`/scenes/${sceneId}`); // includes choicesOut + toScene titles
    const storyScenes = await api(`/stories/${scene.storyId}/scenes`);
    backLink.href = `/story.html?id=${scene.storyId}`;
    root.replaceChildren(renderSceneForm(scene), renderChoices(scene, storyScenes));
    clearStatus(statusEl);
  } catch (err) {
    showError(statusEl, err); // e.g. 404 "scene not found" for a wrong id
  }
}

/** Form for the scene's own fields + a Delete button. */
function renderSceneForm(scene) {
  // A <textarea> takes its starting text from textContent, not from value.
  const form = el("form", {},
    el("label", {}, "Title: ", el("input", { name: "title", value: scene.title, required: true })),
    el("br"),
    el("label", {}, "Body: ", el("textarea", { name: "body", textContent: scene.body })),
    el("br"),
    el("label", {},
      el("input", { type: "checkbox", name: "isEnding", checked: scene.isEnding }),
      " This is an ending",
    ),
    el("br"),
    el("button", { type: "submit", textContent: "Save" }),
    " ",
    // type="button": inside a form, a plain <button> would submit the form.
    el("button", { type: "button", textContent: "Delete scene" }),
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault(); // stop the browser from reloading the page
    showLoading(statusEl, "Saving…");
    try {
      await api(`/scenes/${scene.id}`, {
        method: "PATCH",
        body: {
          title: form.elements.title.value,
          body: form.elements.body.value,
          // .checked is a real boolean; .value of a checkbox is always "on".
          isEnding: form.elements.isEnding.checked,
        },
      });
      await load();
    } catch (err) {
      showError(statusEl, err); // e.g. 400 "title is required"
    }
  });

  const deleteButton = form.querySelector("button[type=button]");
  deleteButton.addEventListener("click", async () => {
    if (!confirm("Delete this scene? Its choices are deleted too.")) return;
    showLoading(statusEl, "Deleting…");
    try {
      // The database cascades: choices from/to this scene disappear with it,
      // and if it was the start scene, the story's startSceneId becomes null.
      await api(`/scenes/${scene.id}`, { method: "DELETE" });
      location.href = `/story.html?id=${scene.storyId}`; // this page has nothing left to show
    } catch (err) {
      showError(statusEl, err);
    }
  });

  return form;
}

/** The choices leaving this scene, each deletable, + a form to add one. */
function renderChoices(scene, storyScenes) {
  // 1. Existing choices: "label → target title" + a Delete button.
  //    The Delete handler is created inside map(), so each one remembers its own choice.id.
  const list = el("ul", {},
    ...scene.choicesOut.map((choice) => {
      const deleteButton = el("button", { type: "button", textContent: "Delete" });
      deleteButton.addEventListener("click", async () => {
        if (!confirm("Delete this choice?")) return;
        showLoading(statusEl, "Deleting choice…");
        try {
          await api(`/choices/${choice.id}`, { method: "DELETE" });
          await load();
        } catch (err) {
          showError(statusEl, err);
        }
      });
      return el("li", {}, `${choice.label} → ${choice.toScene.title} `, deleteButton);
    }),
  );
  if (scene.choicesOut.length === 0) {
    // A scene with no choice must be an ending, or publishing fails (Rule 3: dead end).
    list.append(el("li", { textContent: "No choices yet. Without one, this scene must be an ending." }));
  }

  // 2. "Add a choice" form. One <option> per scene of this story:
  //    the value is the scene id, the visible text is its title.
  const form = el("form", {},
    el("label", {}, "Label: ", el("input", { name: "label", required: true })),
    " ",
    el("label", {}, "Leads to: ",
      el("select", { name: "toSceneId" },
        ...storyScenes.map((s) => el("option", { value: String(s.id), textContent: s.title })),
      ),
    ),
    " ",
    el("button", { type: "submit", textContent: "Add choice" }),
  );

  // 3. Create the choice.
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showLoading(statusEl, "Adding choice…");
    try {
      await api(`/scenes/${scene.id}/choices`, {
        method: "POST",
        body: {
          label: form.elements.label.value,
          // A <select>'s value is always a string ("12"); the API expects a number.
          toSceneId: Number(form.elements.toSceneId.value),
        },
      });
      await load();
    } catch (err) {
      // The dropdown only offers this story's scenes, but a request can be forged
      // from the dev tools, so the server checks Rule 1 and answers 400.
      // Its message is shown here.
      showError(statusEl, err);
    }
  });

  return el("section", {},
    el("h2", { textContent: "Choices leaving this scene" }),
    list,
    el("h3", { textContent: "Add a new choice" }),
    form,
  );
}

load();
