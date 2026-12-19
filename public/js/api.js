/**
 * The front end's single gateway to the server: every page calls api(),
 * never fetch() directly. Request handling and error checking are written
 * once here, so every screen behaves the same way.
 *
 * Usage:
 *   const stories = await api("/stories");                                  // GET: read
 *   const story   = await api("/stories", { method: "POST", body: { title: "Hi" } });
 *   await api("/stories/3", { method: "DELETE" });                           // returns null (204)
 *
 * Success -> resolves with the JSON the server sent (or null for a 204).
 * Failure -> throws an Error whose
 *              .message  is the server's error text ("title is required"),
 *              .status   is the HTTP code (400, 404, 409...),
 *              .details  is the server's extra data, when present
 *                        (the publish refusal: unreachable scenes, dead ends).
 *            Pages catch it and show err.message with showError() (ui.js).
 *
 * @param {string} path  The API path without the "/api" prefix, e.g. "/stories/3".
 * @param {{method?: string, body?: object}} [options]
 *   method - HTTP method, "GET" by default.
 *   body   - a plain object, sent as JSON. Omit it for GET and DELETE.
 * @returns {Promise<any>}
 */
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch("/api" + path, {
    method,
    // The Content-Type header tells Express the body is JSON, so express.json()
    // parses it into req.body. Without it, req.body stays undefined on the server.
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });

  // 204 No Content: the request succeeded and the server sent no body
  // (DELETE routes). Calling res.json() on an empty body would throw.
  if (res.status === 204) return null;

  // Every answer from our API is JSON. The .catch only guards against an
  // unexpected non-JSON answer (a proxy error page, a crash), so it does not
  // break the error handling below.
  const data = await res.json().catch(() => null);

  // fetch() only rejects when the network itself fails. A 400, 404 or 500 is
  // still a "successful" fetch, so res.ok (true for 200-299) must be checked
  // here, and a failed answer turned into a thrown Error the page can catch.
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data?.details;
    throw err;
  }

  return data;
}
