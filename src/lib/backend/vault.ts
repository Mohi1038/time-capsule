import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  isPackedPqEnvelope,
  packPqEnvelope,
  pqDecryptForUser,
  pqEncryptForUser,
  unpackPqEnvelope,
  type UserPqKeyBundle,
} from "@/lib/crypto/post-quantum";
import {
  createSupabaseAdminClient,
  isSupabaseBackendEnabled,
  SUPABASE_VAULT_BUCKET,
} from "@/lib/supabase/client";

export const DATA_DIR = path.join(process.cwd(), ".time-capsule-data");
export const VAULT_DIR = path.join(DATA_DIR, "vault");

export function ensureVaultDir() {
  fs.mkdirSync(VAULT_DIR, { recursive: true });
}

export async function saveVaultFile(
  buffer: Buffer,
  ext: string,
  options?: { ownerId: string; userKeys: UserPqKeyBundle }
): Promise<{ storagePath: string }> {
  const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12) || ".bin";
  const filename = `${crypto.randomUUID()}${
    safeExt.startsWith(".") ? safeExt : `.${safeExt}`
  }`;

  const payload = options
    ? packPqEnvelope(
        pqEncryptForUser(
          buffer,
          options.userKeys,
          `tc-vault-media:${options.ownerId}`
        )
      )
    : buffer;

  if (isSupabaseBackendEnabled()) {
    const admin = createSupabaseAdminClient();
    if (!admin) throw new Error("Supabase admin client unavailable.");
    const objectPath = `${options?.ownerId ?? "shared"}/${filename}.pq`;
    const { error } = await admin.storage
      .from(SUPABASE_VAULT_BUCKET)
      .upload(objectPath, payload, {
        contentType: "application/octet-stream",
        upsert: false,
      });
    if (error) {
      throw new Error(`Supabase vault upload failed: ${error.message}`);
    }
    return { storagePath: objectPath };
  }

  ensureVaultDir();
  const fullPath = path.join(VAULT_DIR, filename);
  const tmpPath = `${fullPath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, payload, { mode: 0o600 });
  fs.renameSync(tmpPath, fullPath);
  return { storagePath: filename };
}

export async function readVaultFile(
  storagePath: string,
  options?: { ownerId: string; userKeys: UserPqKeyBundle }
): Promise<Buffer | null> {
  let raw: Buffer;

  if (isSupabaseBackendEnabled()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return null;
    const { data, error } = await admin.storage
      .from(SUPABASE_VAULT_BUCKET)
      .download(storagePath);
    if (error || !data) return null;
    raw = Buffer.from(await data.arrayBuffer());
  } else {
    const safeName = path.basename(storagePath);
    const fullPath = path.join(VAULT_DIR, safeName);
    if (!fs.existsSync(fullPath)) return null;
    raw = fs.readFileSync(fullPath);
  }

  if (isPackedPqEnvelope(raw)) {
    if (!options) return null;
    const envelope = unpackPqEnvelope(raw);
    if (!envelope) return null;
    try {
      return pqDecryptForUser(
        envelope,
        options.userKeys,
        `tc-vault-media:${options.ownerId}`
      );
    } catch {
      return null;
    }
  }

  return raw;
}

export async function deleteVaultFile(
  storagePath: string | null | undefined
): Promise<void> {
  if (!storagePath) return;

  if (isSupabaseBackendEnabled()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    await admin.storage.from(SUPABASE_VAULT_BUCKET).remove([storagePath]);
    return;
  }

  const safeName = path.basename(storagePath);
  const fullPath = path.join(VAULT_DIR, safeName);
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // ignore cleanup error
  }
}

export async function deleteVaultFiles(
  paths: (string | null | undefined)[]
): Promise<void> {
  const valid = paths.filter((p): p is string => Boolean(p));
  if (valid.length === 0) return;

  if (isSupabaseBackendEnabled()) {
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    await admin.storage.from(SUPABASE_VAULT_BUCKET).remove(valid);
    return;
  }

  for (const p of valid) {
    await deleteVaultFile(p);
  }
}
