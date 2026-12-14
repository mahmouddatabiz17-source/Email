import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { AppError } from "@/lib/app-error";

export type AppSettings = {
  googleClientId: string;
  aiProvider: "gemini" | "xai";
  geminiApiKey: string;
  geminiModel: string;
  xaiApiKey: string;
  xaiModel: string;
};

type StoredSettings = Partial<AppSettings>;

const defaultGeminiModel = "gemini-3.5-flash-lite";
const retiredGeminiModel = "gemini-2.5-flash";

let schemaReady: Promise<void> | undefined;

function resolveGeminiModel(model: string | undefined) {
  return !model || model === retiredGeminiModel ? defaultGeminiModel : model;
}

function getEncryptionKey() {
  const value = process.env.APP_CONFIG_ENCRYPTION_KEY;

  if (!value) {
    throw new AppError(
      "APP_CONFIG_ENCRYPTION_KEY n’est pas configurée dans Vercel.",
      503,
    );
  }

  const key = Buffer.from(value.trim(), "base64");
  if (key.length !== 32) {
    throw new AppError(
      "APP_CONFIG_ENCRYPTION_KEY doit être un secret Base64 de 32 octets.",
      503,
    );
  }

  return key;
}

function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new AppError("DATABASE_URL n’est pas configurée dans Vercel.", 503);
  }

  return neon(databaseUrl);
}

async function ensureSettingsTable() {
  const sql = getDatabase();
  schemaReady ??= sql`
    CREATE TABLE IF NOT EXISTS mailmind_app_settings (
      id SMALLINT PRIMARY KEY CHECK (id = 1),
      encrypted_settings TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
    .then(() => undefined)
    .catch((error: unknown) => {
      schemaReady = undefined;
      throw error;
    });

  await schemaReady;
  return sql;
}

function encryptSettings(settings: StoredSettings) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(settings), "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [iv, authTag, ciphertext].map((part) => part.toString("base64")).join(".");
}

function decryptSettings(encrypted: string): StoredSettings {
  const key = getEncryptionKey();
  const [encodedIv, encodedAuthTag, encodedCiphertext, ...extra] =
    encrypted.split(".");

  if (!encodedIv || !encodedAuthTag || !encodedCiphertext || extra.length > 0) {
    throw new AppError("Les paramètres chiffrés sont illisibles.", 500);
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(encodedIv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(encodedAuthTag, "base64"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(encodedCiphertext, "base64")),
      decipher.final(),
    ]).toString("utf8");
    const parsed: unknown = JSON.parse(plaintext);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new Error("Invalid settings payload");
    }

    const value = parsed as Record<string, unknown>;
    return {
      ...(typeof value.googleClientId === "string"
        ? { googleClientId: value.googleClientId }
        : {}),
      ...(typeof value.xaiApiKey === "string"
        ? { xaiApiKey: value.xaiApiKey }
        : {}),
      ...(typeof value.xaiModel === "string"
        ? { xaiModel: value.xaiModel }
        : {}),
      ...(value.aiProvider === "gemini" || value.aiProvider === "xai"
        ? { aiProvider: value.aiProvider }
        : {}),
      ...(typeof value.geminiApiKey === "string"
        ? { geminiApiKey: value.geminiApiKey }
        : {}),
      ...(typeof value.geminiModel === "string"
        ? { geminiModel: value.geminiModel }
        : {}),
    };
  } catch {
    throw new AppError(
      "Impossible de déchiffrer les paramètres. Vérifiez APP_CONFIG_ENCRYPTION_KEY.",
      500,
    );
  }
}

async function readStoredSettings(): Promise<StoredSettings> {
  const sql = await ensureSettingsTable();
  const rows = await sql`
    SELECT encrypted_settings
    FROM mailmind_app_settings
    WHERE id = 1
    LIMIT 1
  `;
  const encrypted = rows[0]?.encrypted_settings;

  if (encrypted === undefined) return {};
  if (typeof encrypted !== "string") {
    throw new AppError("Les paramètres enregistrés sont illisibles.", 500);
  }

  return decryptSettings(encrypted);
}

export function isSettingsStoreConfigured() {
  const value = process.env.APP_CONFIG_ENCRYPTION_KEY?.trim();
  if (!process.env.DATABASE_URL || !value || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return false;
  }

  const key = Buffer.from(value, "base64");
  return (
    key.length === 32 &&
    key.toString("base64").replace(/=+$/, "") === value.replace(/=+$/, "")
  );
}

export async function getAppSettings(): Promise<AppSettings> {
  const environmentSettings: AppSettings = {
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
    aiProvider:
      process.env.AI_PROVIDER === "xai" ? ("xai" as const) : ("gemini" as const),
    geminiApiKey: process.env.GEMINI_API_KEY ?? "",
    geminiModel: resolveGeminiModel(process.env.GEMINI_MODEL),
    xaiApiKey: process.env.XAI_API_KEY ?? "",
    xaiModel: process.env.XAI_MODEL ?? "grok-4.7",
  };

  if (!isSettingsStoreConfigured()) return environmentSettings;

  const stored = await readStoredSettings();
  return {
    googleClientId: stored.googleClientId || environmentSettings.googleClientId,
    aiProvider: stored.aiProvider || environmentSettings.aiProvider,
    geminiApiKey: stored.geminiApiKey || environmentSettings.geminiApiKey,
    geminiModel: resolveGeminiModel(
      stored.geminiModel || environmentSettings.geminiModel,
    ),
    xaiApiKey: stored.xaiApiKey || environmentSettings.xaiApiKey,
    xaiModel: stored.xaiModel || environmentSettings.xaiModel,
  };
}

export async function getPublicAppSettings(): Promise<{
  storageReady: boolean;
  googleClientIdConfigured: boolean;
  aiProvider: "gemini" | "xai";
  geminiApiKeyConfigured: boolean;
  geminiModel: string;
  xaiApiKeyConfigured: boolean;
  xaiModel: string;
}> {
  const settings = isSettingsStoreConfigured()
    ? await getAppSettings()
    : {
        googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
        aiProvider:
          process.env.AI_PROVIDER === "xai"
            ? ("xai" as const)
            : ("gemini" as const),
        geminiApiKey: process.env.GEMINI_API_KEY ?? "",
        geminiModel: resolveGeminiModel(process.env.GEMINI_MODEL),
        xaiApiKey: process.env.XAI_API_KEY ?? "",
        xaiModel: process.env.XAI_MODEL ?? "grok-4.7",
      };

  return {
    storageReady: isSettingsStoreConfigured(),
    googleClientIdConfigured: Boolean(settings.googleClientId),
    aiProvider: settings.aiProvider,
    geminiApiKeyConfigured: Boolean(settings.geminiApiKey),
    geminiModel: settings.geminiModel,
    xaiApiKeyConfigured: Boolean(settings.xaiApiKey),
    xaiModel: settings.xaiModel,
  };
}

export async function saveAppSettings(
  updates: Pick<AppSettings, "aiProvider" | "geminiModel" | "xaiModel"> &
    Partial<
      Pick<
        AppSettings,
        "googleClientId" | "geminiApiKey" | "xaiApiKey"
      >
    >,
) {
  const stored = await readStoredSettings();
  const next: StoredSettings = {
    ...stored,
    ...(updates.googleClientId
      ? { googleClientId: updates.googleClientId }
      : {}),
    ...(updates.xaiApiKey ? { xaiApiKey: updates.xaiApiKey } : {}),
    ...(updates.geminiApiKey ? { geminiApiKey: updates.geminiApiKey } : {}),
    aiProvider: updates.aiProvider,
    geminiModel: updates.geminiModel,
    xaiModel: updates.xaiModel,
  };
  const encrypted = encryptSettings(next);
  const sql = await ensureSettingsTable();

  await sql`
    INSERT INTO mailmind_app_settings (id, encrypted_settings)
    VALUES (1, ${encrypted})
    ON CONFLICT (id) DO UPDATE
    SET encrypted_settings = EXCLUDED.encrypted_settings,
        updated_at = NOW()
  `;
}
