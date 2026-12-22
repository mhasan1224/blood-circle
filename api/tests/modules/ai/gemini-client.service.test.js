import assert from "node:assert/strict";
import test from "node:test";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.BETTER_AUTH_URL = "http://localhost:5000";
process.env.GEMINI_API_KEY = "test-gemini-key";
process.env.GEMINI_MODEL = "gemini-3.8-flash";

const {
  GEMINI_REQUEST_TIMEOUT_MS,
  GEMINI_DEFAULT_MODEL,
} = await import("../../../src/modules/ai/chat.constants.js");
const {
  createGeminiRequestTimeout,
  generateGeminiReply,
} = await import(
  "../../../src/modules/ai/services/gemini-client.service.js"
);
const { AppError } = await import(
  "../../../src/shared/errors/app-error.js"
);
const { ERROR_CODES } = await import(
  "../../../src/shared/errors/error-codes.js"
);

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const requestPayload = {
  systemInstruction: "Server system instruction",
  contents: [{ role: "user", parts: [{ text: "Hello" }] }],
  maxOutputTokens: 512,
};

const assertSafeError = async (operation, { statusCode, message }) => {
  await assert.rejects(operation, (error) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, statusCode);
    assert.equal(error.code, ERROR_CODES.SERVICE_UNAVAILABLE);
    assert.equal(error.message, message);
    assert.equal(error.message.includes("test-gemini-key"), false);
    assert.equal(error.message.includes("private provider detail"), false);
    return true;
  });
};

const withoutNativeTimeout = async (operation) => {
  const originalTimeout = AbortSignal.timeout;
  AbortSignal.timeout = undefined;

  try {
    return await operation();
  } finally {
    AbortSignal.timeout = originalTimeout;
  }
};

test("uses the documented stable model default and a 15-second timeout", () => {
  assert.equal(GEMINI_DEFAULT_MODEL, "gemini-3.8-flash");
  assert.equal(GEMINI_REQUEST_TIMEOUT_MS, 15_000);
});

test("calls the Gemini REST endpoint with the key in a header and documented payload", async () => {
  let capturedRequest;
  const fetchImpl = async (url, options) => {
    capturedRequest = { url, options };
    return jsonResponse({
      candidates: [
        {
          content: {
            parts: [
              { text: "  General donation ", thought: true },
              { text: "eligibility information.  " },
            ],
          },
          finishReason: "STOP",
        },
      ],
    });
  };

  const result = await generateGeminiReply(requestPayload, {
    fetchImpl,
  });

  assert.deepEqual(result, {
    status: "ok",
    text: "eligibility information.",
  });
  assert.equal(
    capturedRequest.url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
  );
  assert.equal(capturedRequest.options.method, "POST");
  assert.equal(
    capturedRequest.options.headers["x-goog-api-key"],
    "test-gemini-key",
  );
  assert.equal(capturedRequest.options.headers.Accept, "application/json");
  assert.equal(
    capturedRequest.options.headers["Content-Type"],
    "application/json",
  );
  assert.ok(capturedRequest.options.signal instanceof AbortSignal);
  assert.equal(capturedRequest.url.includes("test-gemini-key"), false);
  assert.equal(
    JSON.stringify(capturedRequest.options.headers).includes(
      "x-goog-api-key",
    ),
    true,
  );
  assert.deepEqual(JSON.parse(capturedRequest.options.body), {
    systemInstruction: { parts: [{ text: "Server system instruction" }] },
    contents: [{ role: "user", parts: [{ text: "Hello" }] }],
    generationConfig: { maxOutputTokens: 512 },
  });
});

test("encodes a configured model ID so it cannot alter the request URL path", async () => {
  let capturedUrl;
  const fetchImpl = async (url) => {
    capturedUrl = url;
    return jsonResponse({
      candidates: [{ content: { parts: [{ text: "Safe answer." }] } }],
    });
  };

  await generateGeminiReply(requestPayload, {
    fetchImpl,
    model: "gemini-custom/model?key=leak",
  });

  assert.equal(
    capturedUrl,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-custom%2Fmodel%3Fkey%3Dleak:generateContent",
  );
  assert.equal(capturedUrl.includes("?"), false);
});

test("fails safely without contacting Gemini when the API key is missing", async () => {
  for (const apiKey of [undefined, "", "   ", null]) {
    let fetchCalled = false;

    await assert.rejects(
      generateGeminiReply(requestPayload, {
        apiKey,
        fetchImpl: async () => {
          fetchCalled = true;
          return jsonResponse({ candidates: [] });
        },
      }),
      (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 503);
        assert.equal(error.code, ERROR_CODES.SERVICE_UNAVAILABLE);
        assert.equal(
          error.message,
          "The donation assistant is not configured.",
        );
        return true;
      },
    );

    assert.equal(fetchCalled, false);
  }
});

test("detects provider safety blocks from prompt feedback and candidate finish reasons", async () => {
  const blockedPayloads = [
    { promptFeedback: { blockReason: "SAFETY" } },
    { promptFeedback: { blockReason: "PROHIBITED_CONTENT" } },
    {
      candidates: [
        { finishReason: "SAFETY", content: { parts: [] } },
      ],
    },
    { candidates: [{ finishReason: "BLOCKLIST" }] },
    { candidates: [{ finishReason: "SPII" }] },
  ];

  for (const body of blockedPayloads) {
    const result = await generateGeminiReply(requestPayload, {
      fetchImpl: async () => jsonResponse(body),
    });

    assert.deepEqual(result, { status: "blocked" });
  }
});

test("ignores unspecified block reasons and returns text normally", async () => {
  const result = await generateGeminiReply(requestPayload, {
    fetchImpl: async () =>
      jsonResponse({
        promptFeedback: { blockReason: "BLOCK_REASON_UNSPECIFIED" },
        candidates: [
          { content: { parts: [{ text: "Useful answer." }] }, finishReason: "STOP" },
        ],
      }),
  });

  assert.deepEqual(result, { status: "ok", text: "Useful answer." });
});

test("maps provider failures and malformed responses to safe 502 errors", async () => {
  const safeMessage =
    "The donation assistant is temporarily unavailable. Please try again.";
  const failingFetches = [
    async () => {
      throw new Error("private provider detail test-gemini-key");
    },
    async (_url, options) => {
      assert.ok(options.signal instanceof AbortSignal);
      throw new DOMException("private provider detail", "AbortError");
    },
    async () =>
      jsonResponse(
        { error: { message: "private provider detail test-gemini-key" } },
        500,
      ),
    async () =>
      jsonResponse(
        { error: { message: "private provider detail test-gemini-key" } },
        429,
      ),
    async () => new Response("not json private provider detail", { status: 200 }),
    async () => jsonResponse({}),
    async () => jsonResponse({ candidates: [] }),
    async () => jsonResponse({ candidates: [{}] }),
    async () =>
      jsonResponse({ candidates: [{ content: { parts: "not-array" } }] }),
    async () =>
      jsonResponse({
        candidates: [{ content: { parts: [{ text: "   " }] } }],
      }),
    async () =>
      jsonResponse({
        candidates: [
          { content: { parts: [{ text: "hidden thought", thought: true }] } },
        ],
      }),
    async () => null,
  ];

  for (const fetchImpl of failingFetches) {
    await assertSafeError(
      () =>
        generateGeminiReply(requestPayload, {
          apiKey: "test-gemini-key",
          fetchImpl,
        }),
      { statusCode: 502, message: safeMessage },
    );
  }
});

test("logs the Gemini HTTP status code and includes it in the error cause", async () => {
  let loggedError;
  const originalError = console.error;
  try {
    console.error = (error) => { loggedError = error; };
    await assert.rejects(
      () =>
        generateGeminiReply(requestPayload, {
          apiKey: "test-gemini-key",
          fetchImpl: async () =>
            jsonResponse({ error: { message: "upstream error" } }, 503),
        }),
      (error) => {
        assert.ok(error instanceof AppError);
        assert.equal(error.statusCode, 502);
        assert.equal(error.code, ERROR_CODES.SERVICE_UNAVAILABLE);
        assert.equal(
          error.message,
          "The donation assistant is temporarily unavailable. Please try again.",
        );
        assert.equal(error.cause.message, "Gemini returned HTTP 503.");
        return true;
      },
    );
    assert.ok(loggedError);
    assert.equal(loggedError.provider, "gemini");
    assert.equal(loggedError.statusCode, 503);
    assert.equal(loggedError.message, "Gemini returned an unsuccessful response.");
  } finally {
    console.error = originalError;
  }
});

test("maps provider timeouts to a safe 504 error", async () => {
  const safeMessage =
    "The donation assistant took too long to respond. Please try again.";

  await assertSafeError(
    () =>
      generateGeminiReply(requestPayload, {
        apiKey: "test-gemini-key",
        fetchImpl: async () => {
          throw new DOMException(
            "private provider detail test-gemini-key",
            "TimeoutError",
          );
        },
      }),
    { statusCode: 504, message: safeMessage },
  );

  await assertSafeError(
    () =>
      generateGeminiReply(requestPayload, {
        apiKey: "test-gemini-key",
        fetchImpl: (_url, options) =>
          new Promise((_resolve, reject) => {
            options.signal.addEventListener(
              "abort",
              () => reject(options.signal.reason),
              { once: true },
            );
          }),
        timeoutMs: 20,
      }),
    { statusCode: 504, message: safeMessage },
  );
});

test("uses an AbortController fallback timeout and clears the timer", async () => {
  await withoutNativeTimeout(async () => {
    const timedOut = createGeminiRequestTimeout(20);

    await new Promise((resolve) => {
      timedOut.signal.addEventListener("abort", resolve, { once: true });
    });

    assert.equal(timedOut.signal.aborted, true);
    assert.equal(timedOut.signal.reason?.name, "TimeoutError");

    const completed = createGeminiRequestTimeout(20);
    completed.clear();
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(completed.signal.aborted, false);
  });
});
