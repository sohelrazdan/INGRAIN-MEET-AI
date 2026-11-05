/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Safe fetch helper for INGRAIN MEET AI API endpoints.
 * Guards against unexpected HTML responses (e.g. from Vite SPA fallback, 502/504 proxy errors)
 * preventing "SyntaxError: Unexpected token '<', '<!doctype '... is not valid JSON" errors.
 */
export async function safeFetchJson<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, init);
  const contentType = response.headers.get('content-type') || '';

  // Check if server returned HTML instead of JSON
  if (!contentType.includes('application/json')) {
    const textSnippet = await response.text().catch(() => '');
    const isWarmupOrProxy =
      textSnippet.includes('warmup') ||
      textSnippet.includes('Warmup') ||
      textSnippet.includes('502') ||
      textSnippet.includes('504') ||
      textSnippet.includes('Gateway');

    if (isWarmupOrProxy) {
      throw new Error('The transcription server was temporarily warming up. Please try again in a moment.');
    }
    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status} (${response.statusText || 'Error'})`);
    }
    // If status was 200 but returned HTML, an API route fell through or was intercepted
    console.warn(`[INGRAIN MEET AI] Received non-JSON response for ${input}:`, textSnippet.slice(0, 120));
    throw new Error('Transcription service connection was interrupted. Please try again.');
  }

  let data: any;
  try {
    data = await response.json();
  } catch (err: any) {
    throw new Error(`Failed to parse server response: ${err?.message || 'Invalid JSON'}`);
  }

  if (!response.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed with HTTP ${response.status}`);
  }

  return data as T;
}
