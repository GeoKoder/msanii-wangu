import { randomUUID } from "node:crypto";
import pino from "pino";
import pinoHttp from "pino-http";

const redactedPaths = [
  "req.headers.authorization",
  "req.headers.cookie",
  "headers.authorization",
  "headers.cookie",
  "password",
  "passwordHash",
  "*.password",
  "*.passwordHash",
  "*.apiKey",
  "apiKey",
  "*.accessToken",
  "accessToken",
  "*.refreshToken",
  "refreshToken",
  "*.token",
  "token",
];

export function createLogger({ level, destination } = {}) {
  const options = {
    name: "msanii-wangu-api",
    level: level ?? process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
    base: {
      service: "msanii-wangu-api",
      environment: process.env.NODE_ENV || "development",
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: redactedPaths, censor: "[Redacted]" },
  };

  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();

export function createHttpLogger(instance = logger) {
  return pinoHttp({
    logger: instance,
    genReqId(req, res) {
      const requestId = randomUUID();
      res.setHeader("X-Request-ID", requestId);
      return requestId;
    },
    customLogLevel(req, res, error) {
      if (error || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  });
}
