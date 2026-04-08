import express, { type Express } from "express";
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
