// Helpers for "the three states" (loading / result / error) and the DOM.
// Always textContent, never innerHTML with user text (a scene could contain <script>).

// STEP 6 - "Loading…" in grey
export function showLoading(statusEl, text = "Loading…") {
  // TODO: statusEl.textContent = text;  statusEl.className = "loading";
}

// STEP 6 - the error message in red
export function showError(statusEl, err) {
  // TODO: statusEl.textContent = err.message;  statusEl.className = "error";
}

// STEP 6 - remove the message
export function clearStatus(statusEl) {
  // TODO: statusEl.textContent = "";  statusEl.className = "";
}

// STEP 6 - small createElement helper:
//   el("a", { href: "/x", textContent: "Edit" })        -> <a href="/x">Edit</a>
//   el("li", {}, el("strong", { textContent: "Hi" }), " text")
export function el(tag, props = {}, ...children) {
  // TODO 1: const node = document.createElement(tag);
  // TODO 2: Object.assign(node, props);        // copies href, textContent, className...
  // TODO 3: node.append(...children);          // elements or plain strings
  // TODO 4: return node;
  throw new Error("TODO: el() in public/js/ui.js");
}

// STEP 9 - read ?id=3 from the address bar:  getQueryParam("id") -> "3" (a STRING)
export function getQueryParam(name) {
  // TODO: return new URLSearchParams(location.search).get(name);
  return null;
}
