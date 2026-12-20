// Story list page (index.html): shows every story with links to play and edit
// it, and a form to create a new one. Owner: Partner A.
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el } from "../ui.js";

const statusEl = document.querySelector("#status");
const listEl = document.querySelector("#story-list");
const form = document.querySelector("#new-story-form");

// Fetches GET /api/stories and redraws the whole list.
// Called on page load and again after a story is created.
async function loadStories() {
  showLoading(statusEl);
  try {
    const stories = await api("/stories");
    // replaceChildren, not append: the list is redrawn from scratch each time,
    // so reloading it never shows a story twice.
    if (stories.length === 0) {
      listEl.replaceChildren(el("li", { textContent: "No stories yet." }));
    } else {
      listEl.replaceChildren(...stories.map(renderStory));
    }
    clearStatus(statusEl);
  } catch (err) {
    showError(statusEl, err);
  }
}

// One <li>: "The Cellar (8 scenes, published) Play · Edit".
// The ids go into the links' query strings; the next page reads them back
// with getQueryParam().
function renderStory(story) {
  const count = story._count.scenes;
  const scenes = `${count} ${count === 1 ? "scene" : "scenes"}`;
  return el("li", {},
    el("strong", { textContent: story.title }),
    ` (${scenes}${story.published ? ", published" : ""}) `,
    el("a", { href: `/play.html?story=${story.id}`, textContent: "Play" }),
    " · ",
    el("a", { href: `/story.html?id=${story.id}`, textContent: "Edit" }),
  );
}

form.addEventListener("submit", async (event) => {
  // A form submit normally reloads the page; we send the data with fetch instead.
  event.preventDefault();
  const button = form.querySelector("button");
  // Disabled while the request runs, so a double click cannot create two stories.
  button.disabled = true;
  showLoading(statusEl, "Creating…");
  try {
    // No checks here on purpose: the server validates the title, and its
    // message ("title is required") is what showError displays.
    await api("/stories", { method: "POST", body: { title: form.elements.title.value } });
    form.reset();
    await loadStories();
  } catch (err) {
    showError(statusEl, err);
  } finally {
    // finally runs after success and after failure alike.
    button.disabled = false;
  }
});

loadStories();
