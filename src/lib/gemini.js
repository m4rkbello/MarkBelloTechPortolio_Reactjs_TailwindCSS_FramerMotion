import { buildSystemPrompt } from './systemPrompt';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash-lite';
const SYSTEM_PROMPT = buildSystemPrompt();

const MAX_HISTORY = 10;        // messages sent to Gemini
const MAX_CHARS = 500;         // per visitor message
const SESSION_LIMIT = 20;      // messages per browser session
const COOLDOWN_MS = 1500;      // minimum gap between messages

let lastCall = 0;

function sessionCount() {
  try { return Number(sessionStorage.getItem('markbot_count') || 0); } catch { return 0; }
}
function bumpSession() {
  try { sessionStorage.setItem('markbot_count', String(sessionCount() + 1)); } catch { /* ignore */ }
}

export async function askGemini(messages) {
  if (!API_KEY) throw new Error('Chat is not configured.');
  if (sessionCount() >= SESSION_LIMIT) throw new Error('Message limit reached. Please email Mark directly.');
  if (Date.now() - lastCall < COOLDOWN_MS) throw new Error('Please wait a moment before sending another message.');

  const clean = messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_HISTORY);

  while (clean.length && clean[0].role !== 'user') clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== 'user') throw new Error('Invalid message.');

  const generationConfig = { temperature: 0.3, maxOutputTokens: 700 };
  if (MODEL.includes('2.5')) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  lastCall = Date.now();
  bumpSession();

  const res = await fetch(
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

  if (!res.ok) {
    if (res.status === 429) throw new Error('The assistant is busy right now. Please try again later.');
    throw new Error('The assistant is unavailable right now.');
  }

  const data = await res.json();
  const reply = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  return reply || "Sorry, I couldn't answer that. Try asking about Mark's skills, projects or experience.";
}