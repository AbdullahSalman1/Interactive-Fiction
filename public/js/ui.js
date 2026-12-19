/**
 * Small helpers shared by every page: the three request states and DOM building.
 *
 * THE THREE STATES. The subject requires every screen to show:
 *   1. something while a request is in flight  -> showLoading()
 *   2. the result when it arrives              -> clearStatus(), then draw the data
 *   3. a readable message when it fails        -> showError()
 * A screen that shows nothing for a second looks broken, and the user clicks twice.
 *
 * Each page has one status element, <p id="status" aria-live="polite">, in its
 * HTML. aria-live makes screen readers announce its text whenever it changes.
 * The "loading" and "error" classes are styled in public/css/style.css.
 *
 * SAFETY. Text is always written with textContent, never innerHTML. textContent
 * shows text exactly as it is, so a story titled "<script>...</script>" is
 * displayed as characters instead of being run by the browser.
 */

/**
 * State 1: a request is in flight.
 * @param {HTMLElement} statusEl  The page's status element.
 * @param {string} [text]         What to show, "Loading…" by default ("Saving…", "Creating…").
 */
export function showLoading(statusEl, text = "Loading…") {
  statusEl.textContent = text;
  statusEl.className = "loading";
}

/**
 * State 3: the request failed. Shows the error's message in red.
 * For errors from api(), the message is the server's own explanation,
 * e.g. "title is required" or "the target scene belongs to another story".
 * @param {HTMLElement} statusEl
 * @param {Error|string} err  Usually an Error; a plain string is accepted too.
 */
export function showError(statusEl, err) {
  statusEl.textContent = err?.message || String(err);
  statusEl.className = "error";
}

/**
 * State 2: the result has arrived. Removes the loading or error message;
 * the page then draws the data itself.
 * @param {HTMLElement} statusEl
 */
export function clearStatus(statusEl) {
  statusEl.textContent = "";
  statusEl.className = "";
}

/**
 * Creates a DOM element in one call, instead of createElement followed by
 * one assignment per property and one append per child.
 *
 *   el("a", { href: "/story.html?id=3", textContent: "Edit" })
 *     -> <a href="/story.html?id=3">Edit</a>
 *
 *   el("li", {}, el("strong", { textContent: "The Cellar" }), " (8 scenes)")
 *     -> <li><strong>The Cellar</strong> (8 scenes)</li>
 *
 * Inner el() calls run first, so elements can be nested to build a whole tree.
 *
 * @param {string} tag          The element to create: "li", "a", "button"...
 * @param {object} [props]      DOM properties copied onto the element, written the
 *                              JavaScript way: textContent, className, href, type,
 *                              disabled, htmlFor (not "for"), value...
 * @param {...(Node|string)} children  Elements or plain text to put inside, in order.
 *                              Plain strings become text, never HTML.
 * @returns {HTMLElement}
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

/**
 * Reads one value from the address bar's query string (the part after "?").
 * Pages use it to know which record to show: story.html?id=3 -> "3".
 *
 * The value is always a STRING ("3", not 3), because an address is text.
 * Convert it with Number() before sending it to the API as a number.
 *
 * @param {string} name  The parameter's name, e.g. "id" or "story".
 * @returns {string|null}  The value, or null when the address does not contain it.
 */
export function getQueryParam(name) {
  return new URLSearchParams(location.search).get(name);
}
