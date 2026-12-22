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

const envSchema = z
  .object({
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
    STRIPE_SECRET_KEY: optionalSecret,
    STRIPE_WEBHOOK_SECRET: optionalSecret,
    STRIPE_MIN_AMOUNT_MINOR: z.coerce
      .number()
      .int()
      .min(50)
      .max(99_999_999)
      .default(50),
    STRIPE_MAX_AMOUNT_MINOR: z.coerce
      .number()
      .int()
      .min(50)
      .max(99_999_999)
      .default(99_999_999),

    GEMINI_API_KEY: optionalSecret,
    GEMINI_MODEL: z.preprocess(
      (value) => {
        if (typeof value !== "string") return value;

        const trimmedValue = value.trim();
        return trimmedValue === "" ? undefined : trimmedValue;
      },
      z
        .string()
        .regex(
          /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
          "GEMINI_MODEL must be a valid Gemini model ID.",
        )
        .default("gemini-3.8-flash"),
    ),

    GOOGLE_CLIENT_ID: optionalSecret,
    GOOGLE_CLIENT_SECRET: optionalSecret,
  })
  .superRefine((config, context) => {
    if (config.STRIPE_MIN_AMOUNT_MINOR > config.STRIPE_MAX_AMOUNT_MINOR) {
      context.addIssue({
        code: "custom",
        path: ["STRIPE_MAX_AMOUNT_MINOR"],
        message:
          "STRIPE_MAX_AMOUNT_MINOR must be at least STRIPE_MIN_AMOUNT_MINOR.",
      });
    }

    if (!config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["GOOGLE_CLIENT_ID"],
        message:
          "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together.",
      });
    }

    if (config.GOOGLE_CLIENT_ID && !config.GOOGLE_CLIENT_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["GOOGLE_CLIENT_SECRET"],
        message:
          "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together.",
      });
    }

    if (!config.PAYMENT_ENABLED) return;

    if (!config.STRIPE_SECRET_KEY) {
      context.addIssue({
        code: "custom",
        path: ["STRIPE_SECRET_KEY"],
        message: "STRIPE_SECRET_KEY is required when payments are enabled.",
      });
    }

    if (!config.STRIPE_WEBHOOK_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["STRIPE_WEBHOOK_SECRET"],
        message:
          "STRIPE_WEBHOOK_SECRET is required when payments are enabled.",
      });
    }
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
