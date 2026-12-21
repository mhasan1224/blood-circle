export const SERVER_REQUEST_TIMEOUT_MS = 30_000;
export const SERVER_HEADERS_TIMEOUT_MS = 15_000;
export const SERVER_KEEP_ALIVE_TIMEOUT_MS = 5_000;

export const configureServerTimeouts = (httpServer) => {
  httpServer.requestTimeout = SERVER_REQUEST_TIMEOUT_MS;
  httpServer.headersTimeout = SERVER_HEADERS_TIMEOUT_MS;
  httpServer.keepAliveTimeout = SERVER_KEEP_ALIVE_TIMEOUT_MS;
};
