// Imprime a ANON_KEY pública (JWT HS256 com role "anon") de um JWT_SECRET.
// Uso: JWT_SECRET=... node deploy/make-anon-key.mjs
import { createHmac } from "node:crypto";

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
  throw new Error("Defina JWT_SECRET (mínimo de 32 caracteres)");
}
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ role: "anon", iss: "fitness-reader", iat: Math.floor(Date.now() / 1000) })}`;
console.log(`${unsigned}.${createHmac("sha256", secret).update(unsigned).digest("base64url")}`);
