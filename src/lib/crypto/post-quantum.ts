import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import type { UserSecurityInfo } from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), ".time-capsule-data");
const PQ_MASTER_FILE = path.join(DATA_DIR, ".pq-master.key");
const VAULT_MAGIC = Buffer.from("TCPQ1\0", "ascii");

export const PQ_ALGORITHMS = {
  kem: "ML-KEM-768 + X25519 (NIST FIPS 203 hybrid)",
  cipher: "AES-256-GCM + HKDF-SHA-512",
  signature: "ML-DSA-65 (NIST FIPS 204)",
} as const;

export interface PqHybridEnvelope {
  v: 1;
  alg: "ml-kem-768+x25519+hkdf-sha512+aes-256-gcm";
  kemCiphertext: string; // base64
  ephemeralX25519Pub: string; // base64 spki der
  iv: string; // base64 12 bytes
  tag: string; // base64 16 bytes
  ciphertext: string; // base64
}

export interface PqSignatureBlock {
  algorithm: string;
  keyFingerprint: string;
  sha512Digest: string;
  signature: string; // base64 ML-DSA-65
}

export interface UserPqKeyBundle {
  userId: string;
  mlKemPublicKey: string; // base64
  x25519PublicKeyDer: string; // base64 spki der
  fingerprint: string;
  wrappedSecrets: PqHybridEnvelope;
  createdAt: string;
}

interface MasterPqKeyBundle {
  version: 1;
  mlKemPublicKey: string;
  mlKemSecretKey: string;
  x25519PublicKeyDer: string;
  x25519PrivateKeyDer: string;
  mlDsaPublicKey: string;
  mlDsaSecretKey: string;
  fingerprint: string;
  createdAt: string;
}

let cachedMaster: MasterPqKeyBundle | null = null;

function computeFingerprint(parts: Buffer[]): string {
  const hash = crypto.createHash("sha512");
  for (const part of parts) hash.update(part);
  return hash.digest("hex").slice(0, 16);
}

function isValidMasterBundle(
  parsed: Partial<MasterPqKeyBundle>
): parsed is MasterPqKeyBundle {
  return Boolean(
    parsed.version === 1 &&
      parsed.mlKemPublicKey &&
      parsed.mlKemSecretKey &&
      parsed.x25519PublicKeyDer &&
      parsed.x25519PrivateKeyDer &&
      parsed.mlDsaPublicKey &&
      parsed.mlDsaSecretKey
  );
}

export function generateMasterPqBundle(): MasterPqKeyBundle {
  const kemKeys = ml_kem768.keygen();
  const x25519Keys = crypto.generateKeyPairSync("x25519");
  const dsaKeys = ml_dsa65.keygen();

  const xPubDer = x25519Keys.publicKey.export({
    type: "spki",
    format: "der",
  });
  const xPrivDer = x25519Keys.privateKey.export({
    type: "pkcs8",
    format: "der",
  });

  return {
    version: 1,
    mlKemPublicKey: Buffer.from(kemKeys.publicKey).toString("base64"),
    mlKemSecretKey: Buffer.from(kemKeys.secretKey).toString("base64"),
    x25519PublicKeyDer: xPubDer.toString("base64"),
    x25519PrivateKeyDer: xPrivDer.toString("base64"),
    mlDsaPublicKey: Buffer.from(dsaKeys.publicKey).toString("base64"),
    mlDsaSecretKey: Buffer.from(dsaKeys.secretKey).toString("base64"),
    fingerprint: computeFingerprint([
      Buffer.from(kemKeys.publicKey),
      xPubDer,
      Buffer.from(dsaKeys.publicKey),
    ]),
    createdAt: new Date().toISOString(),
  };
}

function getMasterPqKeys(): MasterPqKeyBundle {
  const envB64 = process.env.PQ_MASTER_KEY_B64?.trim();
  if (envB64) {
    if (cachedMaster && cachedMaster.fingerprint) return cachedMaster;
    const decoded = JSON.parse(
      Buffer.from(envB64, "base64").toString("utf8")
    ) as Partial<MasterPqKeyBundle>;
    if (!isValidMasterBundle(decoded)) {
      throw new Error("Invalid PQ_MASTER_KEY_B64 environment variable.");
    }
    cachedMaster = decoded;
    return decoded;
  }

  if (cachedMaster) return cachedMaster;

  if (process.env.VERCEL) {
    throw new Error(
      "PQ_MASTER_KEY_B64 environment variable is required on Vercel. Run 'npm run pq:secrets' locally to generate one."
    );
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (fs.existsSync(PQ_MASTER_FILE)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(PQ_MASTER_FILE, "utf8")
      ) as Partial<MasterPqKeyBundle>;
      if (isValidMasterBundle(parsed)) {
        cachedMaster = parsed;
        return parsed;
      }
    } catch {
      // Regenerate below if corrupted
    }
  }

  const bundle = generateMasterPqBundle();
  const tmpFile = `${PQ_MASTER_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(bundle, null, 2), { mode: 0o600 });
  fs.renameSync(tmpFile, PQ_MASTER_FILE);
  cachedMaster = bundle;
  return bundle;
}

export function pqHybridEncrypt(
  plaintext: Buffer,
  recipientPub: {
    mlKemPublicKey: Uint8Array;
    x25519PublicKeyDer: Buffer;
  },
  aad: string
): PqHybridEnvelope {
  // 1. Post-quantum encapsulation (NIST FIPS 203 ML-KEM-768)
  const { cipherText: kemCiphertext, sharedSecret: ssPq } =
    ml_kem768.encapsulate(recipientPub.mlKemPublicKey);

  // 2. Classical X25519 ephemeral ECDH
  const eph = crypto.generateKeyPairSync("x25519");
  const ephPubDer = eph.publicKey.export({ type: "spki", format: "der" });
  const recipKeyObj = crypto.createPublicKey({
    key: recipientPub.x25519PublicKeyDer,
    format: "der",
    type: "spki",
  });
  const ssClassical = crypto.diffieHellman({
    privateKey: eph.privateKey,
    publicKey: recipKeyObj,
  });

  // 3. Hybrid key derivation (HKDF-SHA-512)
  const ikm = Buffer.concat([Buffer.from(ssPq), ssClassical]);
  const key = Buffer.from(
    crypto.hkdfSync(
      "sha512",
      ikm,
      Buffer.from(kemCiphertext),
      Buffer.from(`tc-pq-v1|${aad}`, "utf8"),
      32
    )
  );

  // 4. Authenticated AES-256-GCM encryption
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    v: 1,
    alg: "ml-kem-768+x25519+hkdf-sha512+aes-256-gcm",
    kemCiphertext: Buffer.from(kemCiphertext).toString("base64"),
    ephemeralX25519Pub: ephPubDer.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
  };
}

export function pqHybridDecrypt(
  envelope: PqHybridEnvelope,
  recipientSecret: {
    mlKemSecretKey: Uint8Array;
    x25519PrivateKeyDer: Buffer;
  },
  aad: string
): Buffer {
  const kemCt = Buffer.from(envelope.kemCiphertext, "base64");
  const ssPq = ml_kem768.decapsulate(kemCt, recipientSecret.mlKemSecretKey);

  const ephPub = crypto.createPublicKey({
    key: Buffer.from(envelope.ephemeralX25519Pub, "base64"),
    format: "der",
    type: "spki",
  });
  const privKeyObj = crypto.createPrivateKey({
    key: recipientSecret.x25519PrivateKeyDer,
    format: "der",
    type: "pkcs8",
  });
  const ssClassical = crypto.diffieHellman({
    privateKey: privKeyObj,
    publicKey: ephPub,
  });

  const ikm = Buffer.concat([Buffer.from(ssPq), ssClassical]);
  const key = Buffer.from(
    crypto.hkdfSync(
      "sha512",
      ikm,
      kemCt,
      Buffer.from(`tc-pq-v1|${aad}`, "utf8"),
      32
    )
  );

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(envelope.iv, "base64")
  );
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, "base64")),
    decipher.final(),
  ]);
}

export function pqEncryptForMaster(plaintext: Buffer, aad: string): PqHybridEnvelope {
  const master = getMasterPqKeys();
  return pqHybridEncrypt(
    plaintext,
    {
      mlKemPublicKey: Buffer.from(master.mlKemPublicKey, "base64"),
      x25519PublicKeyDer: Buffer.from(master.x25519PublicKeyDer, "base64"),
    },
    aad
  );
}

export function pqDecryptForMaster(envelope: PqHybridEnvelope, aad: string): Buffer {
  const master = getMasterPqKeys();
  return pqHybridDecrypt(
    envelope,
    {
      mlKemSecretKey: Buffer.from(master.mlKemSecretKey, "base64"),
      x25519PrivateKeyDer: Buffer.from(master.x25519PrivateKeyDer, "base64"),
    },
    aad
  );
}

export function createUserPqKeyBundle(userId: string): UserPqKeyBundle {
  const kemKeys = ml_kem768.keygen();
  const x25519Keys = crypto.generateKeyPairSync("x25519");

  const mlKemPub = Buffer.from(kemKeys.publicKey);
  const mlKemSec = Buffer.from(kemKeys.secretKey);
  const xPubDer = x25519Keys.publicKey.export({ type: "spki", format: "der" });
  const xPrivDer = x25519Keys.privateKey.export({
    type: "pkcs8",
    format: "der",
  });

  const secretPayload = Buffer.from(
    JSON.stringify({
      mlKemSecretKey: mlKemSec.toString("base64"),
      x25519PrivateKeyDer: xPrivDer.toString("base64"),
    }),
    "utf8"
  );

  const wrappedSecrets = pqEncryptForMaster(
    secretPayload,
    `tc-user-key:${userId}`
  );

  return {
    userId,
    mlKemPublicKey: mlKemPub.toString("base64"),
    x25519PublicKeyDer: xPubDer.toString("base64"),
    fingerprint: computeFingerprint([mlKemPub, xPubDer]),
    wrappedSecrets,
    createdAt: new Date().toISOString(),
  };
}

function unwrapUserSecretKeys(userKeys: UserPqKeyBundle): {
  mlKemSecretKey: Uint8Array;
  x25519PrivateKeyDer: Buffer;
} {
  const raw = pqDecryptForMaster(
    userKeys.wrappedSecrets,
    `tc-user-key:${userKeys.userId}`
  );
  const parsed = JSON.parse(raw.toString("utf8")) as {
    mlKemSecretKey: string;
    x25519PrivateKeyDer: string;
  };
  return {
    mlKemSecretKey: Buffer.from(parsed.mlKemSecretKey, "base64"),
    x25519PrivateKeyDer: Buffer.from(parsed.x25519PrivateKeyDer, "base64"),
  };
}

export function pqEncryptForUser(
  plaintext: Buffer,
  userKeys: UserPqKeyBundle,
  aad: string
): PqHybridEnvelope {
  return pqHybridEncrypt(
    plaintext,
    {
      mlKemPublicKey: Buffer.from(userKeys.mlKemPublicKey, "base64"),
      x25519PublicKeyDer: Buffer.from(userKeys.x25519PublicKeyDer, "base64"),
    },
    aad
  );
}

export function pqDecryptForUser(
  envelope: PqHybridEnvelope,
  userKeys: UserPqKeyBundle,
  aad: string
): Buffer {
  const secrets = unwrapUserSecretKeys(userKeys);
  return pqHybridDecrypt(envelope, secrets, aad);
}

export function pqSignBytes(data: Buffer): PqSignatureBlock {
  const master = getMasterPqKeys();
  const sig = ml_dsa65.sign(
    data,
    Buffer.from(master.mlDsaSecretKey, "base64")
  );
  return {
    algorithm: PQ_ALGORITHMS.signature,
    keyFingerprint: master.fingerprint,
    sha512Digest: crypto.createHash("sha512").update(data).digest("hex"),
    signature: Buffer.from(sig).toString("base64"),
  };
}

export function pqVerifyBytes(data: Buffer, signatureBase64: string): boolean {
  try {
    const master = getMasterPqKeys();
    const sig = Buffer.from(signatureBase64, "base64");
    return ml_dsa65.verify(
      sig,
      data,
      Buffer.from(master.mlDsaPublicKey, "base64")
    );
  } catch {
    return false;
  }
}

export function canonicalEnvelopeBytes(envelope: PqHybridEnvelope): Buffer {
  return Buffer.from(
    [
      String(envelope.v),
      envelope.alg,
      envelope.kemCiphertext,
      envelope.ephemeralX25519Pub,
      envelope.iv,
      envelope.tag,
      envelope.ciphertext,
    ].join("|"),
    "utf8"
  );
}

export function verifyEnvelopeSignature(
  envelope: PqHybridEnvelope,
  signatureBase64: string
): boolean {
  if (pqVerifyBytes(canonicalEnvelopeBytes(envelope), signatureBase64)) {
    return true;
  }
  // Fallback for pre-canonicalized envelopes (reconstruct JS property order)
  const legacyOrdered = {
    v: envelope.v,
    alg: envelope.alg,
    kemCiphertext: envelope.kemCiphertext,
    ephemeralX25519Pub: envelope.ephemeralX25519Pub,
    iv: envelope.iv,
    tag: envelope.tag,
    ciphertext: envelope.ciphertext,
  };
  return pqVerifyBytes(
    Buffer.from(JSON.stringify(legacyOrdered), "utf8"),
    signatureBase64
  );
}

export function packPqEnvelope(envelope: PqHybridEnvelope): Buffer {
  const jsonBytes = Buffer.from(JSON.stringify(envelope), "utf8");
  return Buffer.concat([VAULT_MAGIC, jsonBytes]);
}

export function isPackedPqEnvelope(buf: Buffer): boolean {
  if (buf.byteLength <= VAULT_MAGIC.byteLength) return false;
  return buf.subarray(0, VAULT_MAGIC.byteLength).equals(VAULT_MAGIC);
}

export function unpackPqEnvelope(buf: Buffer): PqHybridEnvelope | null {
  if (!isPackedPqEnvelope(buf)) return null;
  try {
    return JSON.parse(
      buf.subarray(VAULT_MAGIC.byteLength).toString("utf8")
    ) as PqHybridEnvelope;
  } catch {
    return null;
  }
}

export function getPqSecurityMetadata(
  userKeys?: UserPqKeyBundle
): UserSecurityInfo {
  const master = getMasterPqKeys();
  return {
    kemAlgorithm: PQ_ALGORITHMS.kem,
    cipherAlgorithm: PQ_ALGORITHMS.cipher,
    signatureAlgorithm: PQ_ALGORITHMS.signature,
    keyFingerprint: userKeys?.fingerprint ?? master.fingerprint,
    vaultEncrypted: true,
  };
}
