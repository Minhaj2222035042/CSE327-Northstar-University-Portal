const { GoogleGenAI } = require("@google/genai");

// Only literals from this module can reach the provider.
const prompts = new Map(Object.entries({
  suggestions: "Give three practical ways to improve next semester's grades and prepare for exams.",
  plan: "Write a compact Monday through Sunday study plan balancing lectures, coding, review and rest.",
  attendance: "How can I stop missing morning classes and catch up?",
  coding: "How should I practice programming and debug difficult problems?",
  slides: "How can I turn lecture slides into active recall exercises?",
  exams: "How should I prepare for exams with practice papers?",
  time: "How can I manage time and avoid procrastinating?",
  grades: "How can I improve weak subjects and raise my GPA?"
}));

function createStrategies(generate, now = Date.now) {
  const cache = new Map(), pending = new Map();
  let retryAt = 0;
  return async function strategy(topic) {
    if (!prompts.has(topic)) return null;
    const hit = cache.get(topic);
    if (hit?.expires > now()) return hit.text;
    if (pending.has(topic)) return pending.get(topic);
    if (now() < retryAt) return null;
    const contents = "Coach a fictional first-year computer science student. Friendly simple English, plain text, under 110 words. No calculations. " + prompts.get(topic);
    const job = Promise.resolve().then(() => generate(contents)).then(result => {
      const text = result?.trim();
      if (!text) throw new Error("Empty response");
      cache.set(topic, { text, expires: now() + 3600000 });
      return text;
    }).catch(error => {
      retryAt = now() + ([400, 401, 403, 429].includes(error.status) ? 300000 : 30000);
      return null;
    }).finally(() => pending.delete(topic));
    pending.set(topic, job);
    return job;
  };
}

async function generate(contents) {
  const { GEMINI_API_KEY: apiKey, GEMINI_MODEL: model } = process.env;
  if (!apiKey || !model) return null;
  const client = new GoogleGenAI({ apiKey, vertexai: false,
    httpOptions: { timeout: 30000, retryOptions: { attempts: 1 } } });
  const response = await client.models.generateContent({
    model, contents,
    config: { abortSignal: AbortSignal.timeout(25000), maxOutputTokens: 1200 }
  });
  return response.text;
}

module.exports = { strategy: createStrategies(generate), createStrategies };
