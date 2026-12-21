import assert from "node:assert/strict";
import test from "node:test";

process.env.MONGODB_URI ??= "mongodb://127.0.0.1/blood-circle-tests";
process.env.BETTER_AUTH_SECRET ??=
  "test-secret-that-is-long-enough-for-better-auth";
process.env.IMGBB_API_KEY ??= "test-imgbb-key";

const {
  IMGBB_REQUEST_TIMEOUT_MS,
  createRequestTimeout,
  uploadImageToImgBB,
} = await import(
  "../../../src/modules/uploads/services/imgbb-client.service.js"
);
const { AppError } = await import(
  "../../../src/shared/errors/app-error.js"
);
const { ERROR_CODES } = await import(
  "../../../src/shared/errors/error-codes.js"
);

const approvedUrl = "https://i.ibb.co/abc123/avatar.png";
const image = Object.freeze({
  buffer: Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02,
  ]),
  mimeType: "image/png",
  extension: "png",
});

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const assertProviderError = async (operation) => {
  await assert.rejects(operation, (error) => {
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, 502);
    assert.equal(error.code, ERROR_CODES.SERVICE_UNAVAILABLE);
    assert.equal(
      error.message,
      "Unable to upload your avatar right now. Please try again.",
    );
    assert.equal(error.message.includes("test-imgbb-key"), false);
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

test("uploads through ImgBB with the server-side key and returns only an approved URL", async () => {
  let capturedRequest;

  const fetchImpl = async (url, options) => {
    capturedRequest = { url, options };
    return jsonResponse({ success: true, data: { url: approvedUrl } });
  };

  const result = await uploadImageToImgBB(image, {
    apiKey: "test-imgbb-key",
    fetchImpl,
  });

  assert.equal(result, approvedUrl);
  assert.equal(capturedRequest.url, "https://api.imgbb.com/1/upload");
  assert.equal(capturedRequest.options.method, "POST");
  assert.equal(capturedRequest.options.headers.Accept, "application/json");
  assert.ok(capturedRequest.options.signal instanceof AbortSignal);
  assert.equal(capturedRequest.url.includes("test-imgbb-key"), false);
  assert.equal(
    JSON.stringify(capturedRequest.options.headers).includes("test-imgbb-key"),
    false,
  );
  assert.ok(capturedRequest.options.body instanceof FormData);
  assert.equal(capturedRequest.options.body.get("key"), "test-imgbb-key");
  const uploadedFile = capturedRequest.options.body.get("image");
  assert.ok(uploadedFile instanceof File);
  assert.equal(uploadedFile.name, "avatar.png");
  assert.equal(uploadedFile.type, "image/png");
  assert.deepEqual(
    Buffer.from(await uploadedFile.arrayBuffer()),
    image.buffer,
  );
});

test("fails safely without contacting ImgBB when the API key is missing", async () => {
  let fetchCalled = false;

  await assert.rejects(
    uploadImageToImgBB(image, {
      apiKey: "   ",
      fetchImpl: async () => {
        fetchCalled = true;
        return jsonResponse({ success: true, data: { url: approvedUrl } });
      },
    }),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.statusCode, 503);
      assert.equal(error.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.equal(error.message, "Avatar uploads are not configured.");
      return true;
    },
  );

  assert.equal(fetchCalled, false);
});

test("maps network failures, timeouts, provider errors, and malformed responses to safe 502 errors", async () => {
  const failingFetches = [
    async () => {
      throw new Error("private network failure detail");
    },
    async (_url, options) => {
      assert.ok(options.signal instanceof AbortSignal);
      throw new DOMException("The operation was aborted.", "AbortError");
    },
    async () => jsonResponse({ success: false }, 500),
    async () => new Response("not json", { status: 200 }),
    async () => jsonResponse({ success: false, data: { url: approvedUrl } }),
    async () =>
      jsonResponse({ success: true, data: { url: "https://evil.example/a.png" } }),
    async () =>
      jsonResponse({
        success: true,
        data: { url: "https://user:password@i.ibb.co/abc123/avatar.png" },
      }),
    async () => jsonResponse({ success: true, data: {} }),
  ];

  for (const fetchImpl of failingFetches) {
    await assertProviderError(() =>
      uploadImageToImgBB(image, {
        apiKey: "test-imgbb-key",
        fetchImpl,
      }),
    );
  }
});

test("rejects provider URLs that violate the exact HTTPS i.ibb.co policy", async () => {
  for (const url of [
    "http://i.ibb.co/abc123/avatar.png",
    "https://example.com/abc123/avatar.png",
    "https://sub.i.ibb.co/abc123/avatar.png",
    "https://i.ibb.co:8443/abc123/avatar.png",
    "https://i.ibb.co/abc123/avatar.png ",
    "https://i.ibb.co/abc\\def/avatar.png",
    "https://@i.ibb.co/abc123/avatar.png",
  ]) {
    await assertProviderError(() =>
      uploadImageToImgBB(image, {
        apiKey: "test-imgbb-key",
        fetchImpl: async () =>
          jsonResponse({ success: true, data: { url } }),
      }),
    );
  }
});

test("uses a 15-second provider timeout with an AbortController fallback", async () => {
  assert.equal(IMGBB_REQUEST_TIMEOUT_MS, 15_000);

  await withoutNativeTimeout(async () => {
    let capturedSignal;

    const result = await uploadImageToImgBB(image, {
      apiKey: "test-imgbb-key",
      fetchImpl: async (_url, options) => {
        capturedSignal = options.signal;
        return jsonResponse({ success: true, data: { url: approvedUrl } });
      },
    });

    assert.equal(result, approvedUrl);
    assert.ok(capturedSignal instanceof AbortSignal);
    assert.equal(capturedSignal.aborted, false);
  });
});

test("aborts and clears the fallback timeout signal", async () => {
  await withoutNativeTimeout(async () => {
    const timedOut = createRequestTimeout(20);
    await new Promise((resolve) => {
      timedOut.signal.addEventListener("abort", resolve, { once: true });
    });
    assert.equal(timedOut.signal.aborted, true);
    assert.equal(timedOut.signal.reason?.name, "TimeoutError");

    const completed = createRequestTimeout(20);
    completed.clear();
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(completed.signal.aborted, false);
  });
});
