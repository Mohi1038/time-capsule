import crypto from "node:crypto";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

const sessionSecret = crypto.randomBytes(48).toString("base64url");
const kemKeys = ml_kem768.keygen();
const x25519Keys = crypto.generateKeyPairSync("x25519");
const dsaKeys = ml_dsa65.keygen();

const xPubDer = x25519Keys.publicKey.export({ type: "spki", format: "der" });
const xPrivDer = x25519Keys.privateKey.export({ type: "pkcs8", format: "der" });

const fpHash = crypto.createHash("sha512");
fpHash.update(Buffer.from(kemKeys.publicKey));
fpHash.update(xPubDer);
fpHash.update(Buffer.from(dsaKeys.publicKey));

const pqMasterBundle = {
  version: 1,
  mlKemPublicKey: Buffer.from(kemKeys.publicKey).toString("base64"),
  mlKemSecretKey: Buffer.from(kemKeys.secretKey).toString("base64"),
  x25519PublicKeyDer: xPubDer.toString("base64"),
  x25519PrivateKeyDer: xPrivDer.toString("base64"),
  mlDsaPublicKey: Buffer.from(dsaKeys.publicKey).toString("base64"),
  mlDsaSecretKey: Buffer.from(dsaKeys.secretKey).toString("base64"),
  fingerprint: fpHash.digest("hex").slice(0, 16),
  createdAt: new Date().toISOString(),
};

const pqMasterB64 = Buffer.from(JSON.stringify(pqMasterBundle), "utf8").toString(
  "base64"
);

console.log("# Paste these into Vercel -> Project Settings -> Environment Variables");
console.log(`SESSION_SECRET=${sessionSecret}`);
console.log(`PQ_MASTER_KEY_B64=${pqMasterB64}`);
console.log(`SUPABASE_VAULT_BUCKET=tc-vault`);
