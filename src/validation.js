/**
 * Server-side input validation, shared by every route.
 *
 * Why validate on the server? The browser cannot be trusted: anyone can send
 * any request with the dev tools, curl or Thunder Client, skipping every
 * check the front end does. So the server checks everything it receives.
 *
 * Every function here follows the same contract:
 *   - valid input   -> RETURNS the clean value (trimmed string, real number...)
 *   - invalid input -> THROWS an HttpError(400, "readable message")
 *
 * Routes never send the 400 themselves: Express 5 forwards the thrown error
 * to errorHandler (src/errors.js), which turns it into
 *   400 { "error": "title is required" }
 * and the front end shows that message on screen.
 *
 * 400 vs 404 vs 409 (a classic exam question):
 *   400 Bad Request - the request itself is malformed (missing title, "abc" as an id).
 *   404 Not Found   - the request is well-formed but the record does not exist.
 *   409 Conflict    - well-formed, the record exists, but the current STATE forbids
 *                     it (an illegal move, publishing a broken story).
 */
import { HttpError } from "./errors.js";

/** Only plain digits: "7" and "42" pass; "0x10", "1e3", " 7", "-1", "2.5" do not. */
const DIGITS_ONLY = /^\d+$/;

/**
 * Turns an id into a positive integer, or throws 400.
 *
 * Where ids come from:
 *   - req.params / req.query: ALWAYS strings ("7", never 7). Express never converts them.
 *   - req.body (JSON): may already be a number (7) or a string ("7").
 *
 * Why not just Number(value)? Number() is far too forgiving:
 *   Number("0x10") === 16, Number("1e3") === 1000, Number(true) === 1, Number([5]) === 5.
 * So a request like { "choiceId": true } would silently become choice 1.
 * We therefore accept only real integers or strings made of digits.
 *
 * parseId("7") -> 7      parseId(7) -> 7
 * parseId("abc"), parseId("-1"), parseId("2.5"), parseId(true), parseId(undefined) -> 400
 *
 * @param {unknown} value  The raw value from params, query or body.
 * @param {string}  name   Field name used in the error message ("storyId", "choiceId"...).
 * @returns {number}
 */
export function parseId(value, name = "id") {
  const looksLikeId =
    (typeof value === "number") || (typeof value === "string" && DIGITS_ONLY.test(value));
  const id = looksLikeId ? Number(value) : NaN;

  // isSafeInteger also rejects huge values like "99999999999999999999",
  // which JavaScript cannot store exactly (they would be rounded).
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(400, `${name} must be a positive integer`);
  }
  return id;
}

/**
 * Checks a text field and returns it trimmed, or throws 400.
 *
 * Rejects: non-strings (numbers, null, objects), text longer than `max`, and,
 * unless allowEmpty is true, text that is empty once spaces are removed
 * ("   " is not a real title).
 *
 * requireString("  Hi ", "title")                       -> "Hi"
 * requireString("   ", "title")                         -> 400 "title is required"
 * requireString("", "summary", { allowEmpty: true })    -> ""
 *
 * @param {unknown} value
 * @param {string}  name
 * @param {{max?: number, allowEmpty?: boolean}} [options]
 *   max        - maximum length after trimming (default 200), so nobody can store a novel in a title.
 *   allowEmpty - true for fields that may legitimately be blank (summary, scene body).
 * @returns {string}
 */
export function requireString(value, name, { max = 200, allowEmpty = false } = {}) {
  if (typeof value !== "string") {
    throw new HttpError(400, `${name} is required and must be text`);
  }
  const text = value.trim();
  if (text === "" && !allowEmpty) {
    throw new HttpError(400, `${name} is required`);
  }
  if (text.length > max) {
    throw new HttpError(400, `${name} must be at most ${max} characters`);
  }
  return text;
}

/**
 * Same as requireString, but the field may be left out entirely.
 *
 * Used by PATCH routes: a PATCH only changes the fields it sends.
 *   - field not sent (undefined) -> returns undefined -> the route leaves it unchanged
 *   - field sent                 -> validated exactly like requireString
 *
 * Note the difference between "not sent" and "sent empty":
 *   optionalString(undefined, "title")                    -> undefined (keep the old title)
 *   optionalString("", "title")                           -> 400 (a title cannot be blank)
 *   optionalString("", "summary", { allowEmpty: true })   -> "" (clears the summary)
 *
 * @param {unknown} value
 * @param {string}  name
 * @param {{max?: number, allowEmpty?: boolean}} [options]  Same as requireString.
 * @returns {string|undefined}
 */
export function optionalString(value, name, options) {
  if (value === undefined) return undefined;
  return requireString(value, name, options);
}

/**
 * Checks an optional true/false field (e.g. isEnding), or throws 400.
 *
 * Only real JSON booleans are accepted. The string "false" is rejected on
 * purpose: in JavaScript "false" is truthy, so accepting it would silently
 * turn "false" into true.
 *
 * optionalBoolean(undefined, "isEnding") -> undefined (not sent: leave unchanged)
 * optionalBoolean(true, "isEnding")      -> true
 * optionalBoolean("yes", "isEnding")     -> 400
 *
 * @param {unknown} value
 * @param {string}  name
 * @returns {boolean|undefined}
 */
export function optionalBoolean(value, name) {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    throw new HttpError(400, `${name} must be true or false`);
  }
  return value;
}

/**
 * Reads a page number or page size from the query string.
 * Not sent -> `fallback`. Above `max` -> lowered to `max`, so one caller cannot
 * request everything. Anything that is not a positive integer -> 400.
 *
 * @param {unknown} value
 * @param {string}  name
 * @param {{fallback: number, max?: number}} options
 * @returns {number}
 */
export function parsePageParam(value, name, { fallback, max = 1_000_000 }) {
  if (value === undefined) return fallback;
  return Math.min(parseId(value, name), max);
}
