import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

const corsOrigins = (process.env.CORS_ORIGIN?.trim() || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function corsAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (corsOrigins.includes(origin)) return true;
  if (process.env.NODE_ENV !== "production") {
    if (origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173") {
      return true;
    }
  }
  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      callback(null, corsAllowed(origin));
    },
    credentials: true,
  }),
);
app.use(cookieParser());

/**
 * CSRF protection via Origin header check.
 * State-changing requests that include an Origin header must have it match
 * the CORS allow-list. Tracking webhook endpoints are exempt (no browser session).
 * SameSite=lax cookies already block most CSRF; this adds defense-in-depth.
 */
app.use((req: Request, res: Response, next: NextFunction): void => {
  const method = req.method.toUpperCase();
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    next();
    return;
  }
  // Exempt tracking endpoints — they are called by email clients, not browsers
  const path = req.path.replace(/^\/api/, "");
  if (path.startsWith("/track/")) {
    next();
    return;
  }
  const origin = req.headers.origin as string | undefined;
  if (!origin) {
    // No Origin header = server-to-server or same-origin request — allow
    next();
    return;
  }
  if (!corsAllowed(origin)) {
    res.status(403).json({ error: "Forbidden: origin not allowed" });
    return;
  }
  next();
});

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
