import { config } from '../config.js';

const SYSTEM_PROMPT = `You turn a short, informal to-do note into a clear task for a task tracker.
Reply with JSON only: {"title": string, "description": string, "priority": "low"|"medium"|"high"}.
Rules:
- title: imperative, specific, max 8 words, Title Case. Keep names/tools the user mentioned.
- description: 1-2 short sentences that say what "done" looks like. Do not invent facts like dates, amounts or names that were not given; you may suggest a sensible channel or next step.
- priority: "high" only if the note signals urgency (asap, urgent, today, blocker), "low" for nice-to-haves, otherwise "medium".`;

/**
 * Turns natural language ("follow up with designer") into a structured task
 * suggestion. Uses Groq's OpenAI-compatible API when a key is configured and
 * falls back to local rules otherwise, so the feature never blocks the user.
 */
export async function suggestTask(input, { fetchImpl = fetch } = {}) {
  if (config.groqApiKey) {
    try {
      const ai = await askModel(input, fetchImpl);
      if (ai) return { ...ai, source: 'ai' };
    } catch (err) {
      console.warn('AI suggestion failed, using rules:', err.message);
    }
  }
  return { ...ruleBasedSuggestion(input), source: 'rules' };
}

async function askModel(input, fetchImpl) {
  const res = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.groqApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.groqModel,
      temperature: 0.3,
      max_tokens: 250,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: input },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Groq responded ${res.status}`);

  const data = await res.json();
  const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? '{}');
  return sanitize(parsed);
}

function sanitize(raw) {
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  if (!title) return null;
  const description =
    typeof raw.description === 'string' ? raw.description.trim().slice(0, 2000) : '';
  const priority = ['low', 'medium', 'high'].includes(raw.priority) ? raw.priority : 'medium';
  return { title, description, priority };
}

const URGENT = /\b(asap|urgent(ly)?|immediately|today|eod|blocker|critical)\b/i;
const LOW = /\b(someday|maybe|nice to have|when free|eventually|low priority)\b/i;

const VERB_HINTS = [
  [/^(follow[- ]?up|ping|check in)\b/i, 'Reach out and confirm the current status; note any blockers or next steps.'],
  [/^(call|phone)\b/i, 'Have the call and write down the outcome and agreed next steps.'],
  [/^(email|mail|send|reply)\b/i, 'Send the message and make sure it covers everything needed for a reply.'],
  [/^(review|check|verify|test)\b/i, 'Go through it carefully and record feedback or issues found.'],
  [/^(fix|debug|resolve)\b/i, 'Find the root cause, apply a fix and confirm it works.'],
  [/^(write|draft|prepare|create|make)\b/i, 'Produce a first complete version that is ready to share.'],
  [/^(meet|schedule|book|plan)\b/i, 'Pick a time that works for everyone and share the agenda.'],
  [/^(buy|order|pay)\b/i, 'Complete the purchase and keep the receipt.'],
];

const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'to', 'of', 'on', 'in', 'with', 'at', 'by', 'up']);

export function ruleBasedSuggestion(input) {
  const cleaned = input
    .replace(/\s+/g, ' ')
    .replace(/\b(asap|urgent(ly)?|pls|plz|please)\b/gi, '')
    .replace(/[!.]+$/, '')
    .trim();

  const words = (cleaned || input.trim()).split(' ');
  const title = words
    .map((w, i) => {
      if (/[A-Z]/.test(w.slice(1)) || /\d/.test(w)) return w; // keep acronyms / ids
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ')
    .slice(0, 120);

  const hint = VERB_HINTS.find(([re]) => re.test(cleaned))?.[1] ?? 'Break it into next steps and mark it complete once done.';
  const priority = URGENT.test(input) ? 'high' : LOW.test(input) ? 'low' : 'medium';

  return { title, description: hint, priority };
}
