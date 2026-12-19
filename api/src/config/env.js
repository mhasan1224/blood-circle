import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const optionalSecret = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;

    const trimmedValue = value.trim();
    return trimmedValue === "" ? undefined : trimmedValue;
  },
  z.string().optional(),
);

const booleanFromEnv = (defaultValue) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === "") return defaultValue;
      if (value === "true") return true;
      if (value === "false") return false;

      return value;
    },
    z.boolean(),
  );

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(5000),

  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  SERVER_URL: z.string().url().default("http://localhost:5000"),

  MONGODB_URI: z.string().trim().min(1, "MONGODB_URI is required"),
  DB_NAME: z.string().trim().min(1).default("blood_circle"),

  BETTER_AUTH_SECRET: z
  .string()
  .trim()
  .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:5000"),

  IMGBB_API_KEY: optionalSecret,

  PAYMENT_ENABLED: booleanFromEnv(false),
  SSLCOMMERZ_STORE_ID: optionalSecret,
  SSLCOMMERZ_STORE_PASSWORD: optionalSecret,
  SSLCOMMERZ_IS_LIVE: booleanFromEnv(false),

  GEMINI_API_KEY: optionalSecret,
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:");

  for (const issue of result.error.issues) {
    console.error(`- ${issue.path.join(".")}: ${issue.message}`);
  }

  process.exit(1);
}

export const env = Object.freeze(result.data);
