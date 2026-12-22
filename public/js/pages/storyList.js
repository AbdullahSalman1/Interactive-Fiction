// Story list page (index.html): shows every story with links to play and edit
// it, and a form to create a new one. Owner: Partner A.
import { api } from "../api.js";
import { showLoading, showError, clearStatus, el } from "../ui.js";

const statusEl = document.querySelector("#status");
const listEl = document.querySelector("#story-list");
const form = document.querySelector("#new-story-form");
const searchForm = document.querySelector("#search-form");
const pagerEl = document.querySelector("#pager");
const pageInfoEl = document.querySelector("#page-info");
const prevButton = document.querySelector("#prev-page");
const nextButton = document.querySelector("#next-page");

let page = 1; // the page on screen; back to 1 whenever the search changes

// Fetches GET /api/stories and redraws the whole list.
// Called on page load and again after a story is created.
async function loadStories() {
  showLoading(statusEl);
  try {
    // URLSearchParams escapes what the user typed ("&", spaces...).
    const query = new URLSearchParams({ page, q: searchForm.elements.q.value });
    // "" means "all": the server only accepts true or false, so leave it out.
    const published = searchForm.elements.published.value;
    if (published) query.set("published", published);

    const { items: stories, perPage, total } = await api(`/stories?${query}`);
    // replaceChildren, not append: the list is redrawn from scratch each time,
    // so reloading it never shows a story twice.
    if (stories.length === 0) {
      listEl.replaceChildren(el("li", { textContent: "No stories found." }));
    } else {
      listEl.replaceChildren(...stories.map(renderStory));
    }
    renderPager(perPage, total);
    clearStatus(statusEl);
  } catch (err) {
    showError(statusEl, err);
  }
}

// Previous / Next. Hidden when everything fits on one page.
function renderPager(perPage, total) {
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  pagerEl.hidden = pageCount === 1;
  pageInfoEl.textContent = `Page ${page} of ${pageCount}`;
  prevButton.disabled = page <= 1;
  nextButton.disabled = page >= pageCount;
}

function goToPage(newPage) {
  page = newPage;
  // Locked until the answer arrives, so a double click cannot skip a page.
  prevButton.disabled = true;
  nextButton.disabled = true;
  return loadStories();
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
    // Clear the search and go to page 1, where the newest story is.
    searchForm.reset();
    await goToPage(1);
  } catch (err) {
    showError(statusEl, err);
  } finally {
    // finally runs after success and after failure alike.
    button.disabled = false;
  }
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  goToPage(1);
});
prevButton.addEventListener("click", () => goToPage(page - 1));
nextButton.addEventListener("click", () => goToPage(page + 1));

loadStories();
