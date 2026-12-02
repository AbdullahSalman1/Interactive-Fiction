// The ONLY place the front end calls fetch. Every page imports this.
//
// Usage:
//   const stories = await api("/stories");
//   const story   = await api("/stories", { method: "POST", body: { title: "Hi" } });
//   await api("/stories/3", { method: "DELETE" });   // returns null (204)
//
// On a 4xx/5xx it THROWS an Error whose .message is the server's error text,
// .status is the HTTP code, .details is the server's details (publish refusal).

// STEP 6
export async function api(path, { method = "GET", body } = {}) {
  // TODO 1: const res = await fetch("/api" + path, {
  //           method,
  //           headers: body ? { "Content-Type": "application/json" } : {},
  //           body: body ? JSON.stringify(body) : undefined,
  //         });

  // TODO 2: if (res.status === 204) return null;     // 204 has NO body - don't parse it!

  // TODO 3: const data = await res.json().catch(() => null);

  // TODO 4: fetch does NOT reject on 404 or 500 - check res.ok yourself:
  //         if (!res.ok) {
  //           const err = new Error(data?.error || `Request failed (${res.status})`);
  //           err.status = res.status;
  //           err.details = data?.details;
  //           throw err;
  //         }

  // TODO 5: return data;

  throw new Error("TODO: api() in public/js/api.js");
}
