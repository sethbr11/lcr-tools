/* ==========================================================================
   TESTING FUNCTIONS
   ========================================================================== */

/**
 * Builds a fetch Response with a JSON body.
 *
 * @param body - JSON body.
 * @param status - HTTP status.
 * @returns Response.
 */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
