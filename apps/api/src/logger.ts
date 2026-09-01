import pino from "pino";
import { env, isProd } from "./env.js";

export const logger = pino({
  level: isProd ? "info" : "debug",
  transport: isProd ? undefined : { target: "pino/file", options: { destination: 1 } },
  // Credentials and tokens must never reach the log.
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.body.password",
      "req.body.refreshToken",
      "req.body.otp",
      "*.passwordHash",
      "*.totpSecret",
    ],
    censor: "[redacted]",
  },
  base: { env: env.NODE_ENV },
});
