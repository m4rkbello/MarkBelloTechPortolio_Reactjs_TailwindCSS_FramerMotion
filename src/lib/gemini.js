import { buildSystemPrompt } from './systemPrompt';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.5-flash-lite';
const SYSTEM_PROMPT = buildSystemPrompt();

const MAX_HISTORY = 10;        // messages sent to Gemini
const MAX_CHARS = 500;         // per visitor message
const SESSION_LIMIT = 20;      // successful messages per browser session
const COOLDOWN_MS = 1500;      // minimum gap between messages

let lastCall = 0;

function sessionCount() {
  try { return Number(sessionStorage.getItem('markbot_count') || 0); } catch { return 0; }
}
function bumpSession() {
  try { sessionStorage.setItem('markbot_count', String(sessionCount() + 1)); } catch { /* ignore */ }
}

// Visitors get a friendly message. While developing (npm run dev) you see the real error.
function friendlyError(status, detail) {
  if (import.meta.env.DEV) return `[DEV ${status}] ${detail || 'No details returned.'}`;
  if (status === 400 || status === 401 || status === 403) return 'The assistant is not configured correctly. Please email Mark directly.';
  if (status === 404) return 'The assistant is unavailable right now.';
  if (status === 429) return 'The assistant is busy right now. Please try again later.';
  if (status >= 500) return 'Google\u2019s AI service is having problems. Please try again soon.';
  return 'The assistant is unavailable right now.';
}

export async function askGemini(messages) {
  if (!API_KEY) {
    console.error('[MarkBot] VITE_GEMINI_API_KEY is missing. Check .env and restart npm run dev.');
    throw new Error(import.meta.env.DEV ? '[DEV] API key missing. Check .env and restart the dev server.' : 'Chat is not configured.');
  }
  if (sessionCount() >= SESSION_LIMIT) throw new Error('Message limit reached. Please email Mark directly.');
  if (Date.now() - lastCall < COOLDOWN_MS) throw new Error('Please wait a moment before sending another message.');

  const clean = messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_HISTORY);

  while (clean.length && clean[0].role !== 'user') clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== 'user') throw new Error('Invalid message.');

  const generationConfig = { maxOutputTokens: 700 };

  lastCall = Date.now();

  // 1) Network request
  let res;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: clean.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          })),
          generationConfig,
        }),
      }
    );
  } catch (err) {
    console.error('[MarkBot] Network/CORS error:', err);
    throw new Error('Network error. Please check your connection and try again.');
  }

  // 2) HTTP error from Gemini (bad key, wrong model, quota, referrer block...)
  if (!res.ok) {
    let detail = '';
    try {
      const errBody = await res.json();
      detail = errBody?.error?.message || '';
      console.error('[MarkBot] Gemini API error', res.status, `(model: ${MODEL})`, errBody);
    } catch {
      console.error('[MarkBot] Gemini API error', res.status, `(model: ${MODEL})`);
    }
    throw new Error(friendlyError(res.status, detail));
  }

  // 3) Parse the successful response
  let data;
  try {
    data = await res.json();
  } catch (err) {
    console.error('[MarkBot] Could not parse Gemini response:', err);
    throw new Error('The assistant sent an unreadable response. Please try again.');
  }

  if (data.promptFeedback?.blockReason) {
    console.warn('[MarkBot] Prompt blocked:', data.promptFeedback);
    throw new Error('Sorry, I can\u2019t answer that. Try asking about Mark\u2019s skills, projects or experience.');
  }

  const reply = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (!reply) console.warn('[MarkBot] Empty reply:', data);

  bumpSession(); // only count successful messages
  return reply || "Sorry, I couldn't answer that. Try asking about Mark's skills, projects or experience.";
}