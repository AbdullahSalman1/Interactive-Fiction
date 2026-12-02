// Page 1 - Story list (index.html)     (owner: Partner A)
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el } from "../ui.js";

const statusEl = document.querySelector("#status");
const listEl = document.querySelector("#story-list");
const form = document.querySelector("#new-story-form");

// STEP 6 - fetch the stories and show them (three states!)
async function loadStories() {
  // TODO 1: showLoading(statusEl);                       <- state 1: in flight
  // TODO 2: try {
  //           const stories = await api("/stories");
  //           if (stories.length === 0) -> listEl.replaceChildren(el("li", { textContent: "No stories yet." }))
  //           else -> listEl.replaceChildren(...stories.map(renderStory));
  //           clearStatus(statusEl);                      <- state 2: result
  //         } catch (err) {
  //           showError(statusEl, err);                   <- state 3: readable error
  //         }
  //
  // STEP 14: when GET /api/stories becomes paginated ({ items, page, total }),
  //          use data.items here and add Previous / Next buttons.
}

// STEP 6 - one <li> per story: title, scene count, "Play" and "Edit" links
function renderStory(story) {
  // TODO: return el("li", {},
  //         el("strong", { textContent: story.title }),
  //         ` (${story._count.scenes} scenes${story.published ? ", published" : ""}) `,
  //         el("a", { href: `/play.html?story=${story.id}`, textContent: "Play" }),
  //         " · ",
  //         el("a", { href: `/story.html?id=${story.id}`, textContent: "Edit" }),
  //       );
}

// STEP 6 - create a story
form.addEventListener("submit", async (event) => {
  // TODO 1: event.preventDefault();             // stop the browser reloading the page
  // TODO 2: const button = form.querySelector("button"); button.disabled = true;   // no double click
  // TODO 3: showLoading(statusEl, "Creating…");
  // TODO 4: try {
  //           await api("/stories", { method: "POST", body: { title: form.elements.title.value } });
  //           form.reset();
  //           await loadStories();
  //         } catch (err) {
  //           showError(statusEl, err);          // e.g. "title is required" from the server
  //         } finally {
  //           button.disabled = false;
  //         }
});

loadStories();
