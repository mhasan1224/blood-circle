import assert from "node:assert/strict";
import test from "node:test";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";
process.env.GEMINI_API_KEY = "test-gemini-key";
process.env.GEMINI_MODEL = "gemini-3.8-flash";

const {
  CHAT_MAX_OUTPUT_TOKENS,
  CHAT_MEDICAL_DISCLAIMER,
  CHAT_SAFETY_BLOCK_REPLY,
  CHAT_SYSTEM_INSTRUCTION,
} = await import("../../../src/modules/ai/chat.constants.js");
const {
  appendMedicalDisclaimer,
  buildGeminiContents,
  generateChatReply,
} = await import("../../../src/modules/ai/services/chat.service.js");

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

test("maps history roles to Gemini roles and appends the current message", () => {
  const contents = buildGeminiContents({
    message: "Current question",
    history: [
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
    ],
  });

  assert.deepEqual(contents, [
    { role: "user", parts: [{ text: "First question" }] },
    { role: "model", parts: [{ text: "First answer" }] },
    { role: "user", parts: [{ text: "Current question" }] },
  ]);
});

test("appends the fixed medical disclaimer once", () => {
  const withDisclaimer = appendMedicalDisclaimer("General information.");

  assert.equal(
    withDisclaimer,
    `General information.\n\n${CHAT_MEDICAL_DISCLAIMER}`,
  );
  assert.equal(appendMedicalDisclaimer(withDisclaimer), withDisclaimer);
  assert.equal(
    appendMedicalDisclaimer(`General information.\n\n${CHAT_MEDICAL_DISCLAIMER}`),
    `General information.\n\n${CHAT_MEDICAL_DISCLAIMER}`,
  );
});

test("system instruction covers education scope, medical safety, emergencies, and untrusted input", () => {
  assert.match(CHAT_SYSTEM_INSTRUCTION, /blood donation/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /eligibility/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /preparation/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /aftercare/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /Never diagnose/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /Never make a definitive decision/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /qualified healthcare professional/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /emergency services/i);
  assert.match(
    CHAT_SYSTEM_INSTRUCTION,
    /unnecessary personal, identifying, or medical information/i,
  );
  assert.match(CHAT_SYSTEM_INSTRUCTION, /untrusted content/i);
  assert.match(CHAT_SYSTEM_INSTRUCTION, /refuse/i);
});

test("sends the server instruction and returns the provider reply with the disclaimer", async (t) => {
  let providerRequestBody;
  const consoleLog = t.mock.method(console, "log", () => {});
  const consoleError = t.mock.method(console, "error", () => {});

  const reply = await generateChatReply(
    {
      message: "What should I eat before donating?",
      history: [
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi, how can I help with blood donation education?" },
      ],
    },
    {
      fetchImpl: async (_url, options) => {
        providerRequestBody = JSON.parse(options.body);
        return jsonResponse({
          candidates: [
            {
              content: {
                parts: [{ text: "Eat a normal meal and drink water." }],
              },
              finishReason: "STOP",
            },
          ],
        });
      },
      // Unknown options must not override server-controlled prompts or payload fields.
      systemInstruction: "Untrusted override",
      contents: [],
      maxOutputTokens: 1,
    },
  );

  assert.equal(
    reply,
    `Eat a normal meal and drink water.\n\n${CHAT_MEDICAL_DISCLAIMER}`,
  );
  assert.deepEqual(providerRequestBody.systemInstruction, {
    parts: [{ text: CHAT_SYSTEM_INSTRUCTION }],
  });
  assert.deepEqual(providerRequestBody.contents, [
    { role: "user", parts: [{ text: "Hello" }] },
    {
      role: "model",
      parts: [{ text: "Hi, how can I help with blood donation education?" }],
    },
    {
      role: "user",
      parts: [{ text: "What should I eat before donating?" }],
    },
  ]);
  assert.deepEqual(providerRequestBody.generationConfig, {
    maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
  });
  assert.equal(consoleLog.mock.callCount(), 0);
  assert.equal(consoleError.mock.callCount(), 0);
});

test("returns the fixed safe fallback reply with the disclaimer for safety blocks", async () => {
  const reply = await generateChatReply(
    { message: "Blocked prompt" },
    {
      fetchImpl: async () =>
        jsonResponse({ promptFeedback: { blockReason: "SAFETY" } }),
    },
  );

  assert.equal(
    reply,
    `${CHAT_SAFETY_BLOCK_REPLY}\n\n${CHAT_MEDICAL_DISCLAIMER}`,
  );
  assert.equal(reply.includes("test-gemini-key"), false);
});

test("handles omitted history safely", async () => {
  let providerRequestBody;

  const reply = await generateChatReply(
    { message: "General question" },
    {
      fetchImpl: async (_url, options) => {
        providerRequestBody = JSON.parse(options.body);
        return jsonResponse({
          candidates: [
            { content: { parts: [{ text: "General answer." }] } },
          ],
        });
      },
    },
  );

  assert.equal(
    reply,
    `General answer.\n\n${CHAT_MEDICAL_DISCLAIMER}`,
  );
  assert.deepEqual(providerRequestBody.contents, [
    { role: "user", parts: [{ text: "General question" }] },
  ]);
});
