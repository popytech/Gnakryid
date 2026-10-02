import { createHash, randomBytes } from "node:crypto";

function base64url(input: Buffer): string {
  return input.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Valeur aléatoire encodée en base64url — pour `state`, `nonce` et le PKCE `code_verifier`. */
export function randomToken(bytes = 32): string {
  return base64url(randomBytes(bytes));
}

/** `code_challenge` S256 dérivé d'un `code_verifier`, pour l'Authorization Code + PKCE. */
export function codeChallengeS256(verifier: string): string {
  return base64url(createHash("sha256").update(verifier).digest());
}
