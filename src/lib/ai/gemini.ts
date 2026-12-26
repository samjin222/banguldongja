import { GoogleGenAI } from "@google/genai";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.");
    this.name = "AiNotConfiguredError";
  }
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

let cachedClient: GoogleGenAI | null = null;

/** 요청 처리 시점에만 Gemini 클라이언트를 만든다(모듈 최상단에서 throw 하지 않음). */
export function getGenAI(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiNotConfiguredError();
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}
