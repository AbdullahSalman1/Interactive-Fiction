/**
 * Page 2 - Story editor, opened as /story.html?id=3
 *
 * Four blocks, top to bottom:
 *   1. renderDetailsForm  title, summary, start scene dropdown, Save
 *   2. renderScenes       the story's scenes (links to the scene editor) + "new scene" form
 *   3. renderPublish      Publish button; if refused (409), the list of problems
 *   4. renderDelete       delete the whole story
 *
 * After every change the page calls load() again and redraws from fresh
 * server data, so the screen always matches the database.
 */
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el, getQueryParam } from "../ui.js";

const statusEl = document.querySelector("#status");
const root = document.querySelector("#story-editor");
const storyId = getQueryParam("id"); // a STRING like "3", or null

/** Fetches the story (GET /api/stories/:id includes its scenes) and draws the page. */
async function load() {
  if (!storyId) {
    showError(statusEl, "No story id in the address (expected story.html?id=...)");
    return;
  }
  showLoading(statusEl);
  try {
    const story = await api(`/stories/${storyId}`);
    render(story);
    clearStatus(statusEl);
  } catch (err) {
    showError(statusEl, err); // e.g. 404 "story not found"
  }
}

/** Rebuilds the whole editor. replaceChildren removes the old blocks, so redrawing never duplicates them. */
function render(story) {
  root.replaceChildren(
    renderDetailsForm(story),
    renderScenes(story),
    renderPublish(story),
    renderDelete(story),
  );
}

/** Block 1: the story's own fields. */
function renderDetailsForm(story) {
  // Start scene dropdown: a "— none —" option (value "") plus one option per scene.
  // The option whose scene is the current start scene is pre-selected.
  const form = el("form", {},
    el("label", {}, "Title: ", el("input", { name: "title", value: story.title, required: true })),
    el("br"),
    el("label", {}, "Summary: ", el("textarea", { name: "summary", textContent: story.summary })),
    el("br"),
    el("label", {}, "Start scene: ",
      el("select", { name: "startSceneId" },
        el("option", { value: "", selected: story.startSceneId === null, textContent: "— none —" }),
        ...story.scenes.map((scene) =>
          el("option", {
            value: String(scene.id),
            selected: scene.id === story.startSceneId,
            textContent: scene.title,
          }),
        ),
      ),
    ),
    el("br"),
    el("button", { type: "submit", textContent: "Save" }),
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault(); // stop the browser from reloading the page
    const button = form.querySelector("button");
    button.disabled = true; // no double submit while the request runs
    showLoading(statusEl, "Saving…");
    try {
      // A <select>'s value is a string: "" means "none" -> null (clears the start
      // scene), otherwise convert "12" to 12. The server rejects a scene from
      // another story with 400.
      const value = form.elements.startSceneId.value;
      const startSceneId = value === "" ? null : Number(value);
      await api(`/stories/${story.id}`, {
        method: "PATCH",
        body: {
          title: form.elements.title.value,
          summary: form.elements.summary.value,
          startSceneId,
        },
      });
      await load();
    } catch (err) {
      showError(statusEl, err);
    } finally {
      button.disabled = false; // runs on success AND on failure
    }
  });

  return form;
}

/** Block 2: the scenes, as links to the scene editor, + a form to add one. */
function renderScenes(story) {
  const sceneList = el("ul", {},
    ...story.scenes.map((scene) =>
      el("li", {},
        el("a", { href: `/scene.html?id=${scene.id}`, textContent: scene.title }),
        scene.id === story.startSceneId ? " ★ start" : "",
        scene.isEnding ? " (ending)" : "",
      ),
    ),
  );
  if (story.scenes.length === 0) {
    sceneList.append(el("li", { textContent: "No scenes yet. Add the first one below." }));
  }

  const addSceneForm = el("form", {},
    el("label", {}, "New scene title: ", el("input", { name: "title", required: true })),
    " ",
    el("button", { type: "submit", textContent: "Add scene" }),
  );

  addSceneForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = addSceneForm.querySelector("button");
    button.disabled = true;
    showLoading(statusEl, "Creating…");
    try {
      // The story id is in the URL, not the body: the scene can only be created
      // in this story. body and isEnding are optional; the writer fills them in
      // later in the scene editor.
      await api(`/stories/${story.id}/scenes`, {
        method: "POST",
        body: { title: addSceneForm.elements.title.value },
      });
      await load();
    } catch (err) {
      showError(statusEl, err);
    } finally {
      button.disabled = false;
    }
  });

  return el("section", {},
    el("h2", { textContent: "Scenes" }),
    sceneList,
    addSceneForm,
  );
}

/**
 * Turns [{id, title}, ...] into links separated by commas:
 *   <a href="/scene.html?id=9">The attic (#9)</a>, <a ...>...</a>
 * Each link opens the scene editor, so the writer can fix the problem directly.
 */
function sceneLinks(scenes) {
  return scenes.flatMap((scene, index) => [
    ...(index > 0 ? [", "] : []),
    el("a", { href: `/scene.html?id=${scene.id}`, textContent: `${scene.title} (#${scene.id})` }),
  ]);
}

/** Block 3: Publish (Rule 3). The server checks the story graph; this page only shows the result. */
function renderPublish(story) {
  const publishButton = el("button", {
    type: "button",
    textContent: story.published ? "Published ✓" : "Publish",
    disabled: story.published,
  });
  const problems = el("div"); // filled only when publishing is refused

  publishButton.addEventListener("click", async () => {
    publishButton.disabled = true;
    showLoading(statusEl, "Checking the story…");
    try {
      await api(`/stories/${story.id}/publish`, { method: "POST" });
      await load(); // redraws: the button now says "Published ✓"
    } catch (err) {
      showError(statusEl, err); // "this story cannot be published", or any other error
      publishButton.disabled = false;

      // 409 = the story graph is broken. err.details (set by api.js from the
      // response body) says exactly what is wrong: show it as a readable list.
      if (err.status === 409 && err.details) {
        const { missingStart, unreachable = [], deadEnds = [] } = err.details;
        const items = [];
        if (missingStart) {
          items.push(el("li", { textContent: "No start scene set (choose one above)." }));
        }
        if (unreachable.length > 0) {
          items.push(el("li", {}, "Unreachable from the start: ", ...sceneLinks(unreachable)));
        }
        if (deadEnds.length > 0) {
          items.push(el("li", {}, "Dead ends (no choice and not an ending): ", ...sceneLinks(deadEnds)));
        }
        problems.replaceChildren(el("ul", {}, ...items));
      }
    }
  });

  return el("section", {},
    el("h2", { textContent: "Publish" }),
    publishButton,
    problems,
  );
}

/** Block 4: delete the story. The database cascades: its scenes and choices go too. */
function renderDelete(story) {
  const deleteButton = el("button", { type: "button", textContent: "Delete story" });

  deleteButton.addEventListener("click", async () => {
    if (!confirm(`Delete "${story.title}" and all its scenes?`)) return;
    showLoading(statusEl, "Deleting…");
    try {
      await api(`/stories/${story.id}`, { method: "DELETE" }); // 204 -> api() returns null
      location.href = "/"; // the story no longer exists: back to the list
    } catch (err) {
      showError(statusEl, err);
    }
  });

  return el("section", {}, deleteButton);
}

load();
