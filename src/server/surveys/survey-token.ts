import { randomBytes } from "node:crypto";

// 256 random bits, as a session id has, so a link cannot be guessed.
export const SURVEY_TOKEN_BYTES = 32;
export const SURVEY_TOKEN_FORM = /^[A-Za-z0-9_-]{43}$/;

/** 32 bytes from node:crypto randomBytes, unpadded base64url: 43 characters. */
export function newSurveyToken(): string {
  return randomBytes(SURVEY_TOKEN_BYTES).toString("base64url");
}
