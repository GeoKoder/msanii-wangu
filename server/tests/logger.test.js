import express from "express";
import request from "supertest";
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { createHttpLogger, createLogger } from "../src/lib/logger.js";

function makeLogSink() {
  const stream = new PassThrough();
  let output = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    output += chunk;
  });

  const logger = createLogger({ level: "info", destination: stream });
  return {
    logger,
    read: () => output.trim().split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line)),
  };
}

describe("Pino logging", () => {
  it("writes request and operation logs with a shared request ID and status levels", async () => {
    const sink = makeLogSink();
    const app = express();
    app.use(createHttpLogger(sink.logger));
    app.get("/ok", (req, res) => {
      req.log.info({ businessId: "business-1" }, "business.profile.loaded");
      res.status(200).json({ success: true });
    });
    app.get("/missing", (req, res) => res.sendStatus(404));
    app.get("/failed", (req, res) => res.sendStatus(500));

    const success = await request(app).get("/ok");
    await request(app).get("/missing");
    await request(app).get("/failed");
    await new Promise((resolve) => setImmediate(resolve));

    const logs = sink.read();
    const operation = logs.find((entry) => entry.msg === "business.profile.loaded");
    const successRequest = logs.find((entry) => entry.req?.url === "/ok" && entry.res?.statusCode === 200);
    const missingRequest = logs.find((entry) => entry.req?.url === "/missing");
    const failedRequest = logs.find((entry) => entry.req?.url === "/failed");

    expect(success.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/i);
    expect(operation).toMatchObject({ businessId: "business-1" });
    expect(operation.req.id).toBe(success.headers["x-request-id"]);
    expect(successRequest.level).toBe(30);
    expect(missingRequest.level).toBe(40);
    expect(failedRequest.level).toBe(50);
  });

  it("redacts credentials and passwords from structured fields", async () => {
    const sink = makeLogSink();

    sink.logger.info({
      password: "do-not-log",
      passwordHash: "also-secret",
      auth: { apiKey: "private-key", token: "private-token" },
      safeField: "visible",
    }, "redaction.check");
    await new Promise((resolve) => setImmediate(resolve));

    const [entry] = sink.read();
    expect(entry).toMatchObject({
      password: "[Redacted]",
      passwordHash: "[Redacted]",
      auth: { apiKey: "[Redacted]", token: "[Redacted]" },
      safeField: "visible",
    });
  });
});
