import * as PortOne from "@portone/server-sdk";

export class PortOneNotConfiguredError extends Error {
  constructor() {
    super("PORTONE_API_SECRET 환경 변수가 설정되지 않았습니다.");
    this.name = "PortOneNotConfiguredError";
  }
}

export function isPortOneConfigured(): boolean {
  return Boolean(process.env.PORTONE_API_SECRET);
}

type PortOneSdkClient = ReturnType<typeof PortOne.PortOneClient>;

let cachedClient: PortOneSdkClient | null = null;

/** 요청 처리 시점에만 포트원 V2 서버 클라이언트를 만든다(모듈 최상단에서 throw 하지 않음). */
export function getPortoneClient(): PortOneSdkClient {
  if (cachedClient) return cachedClient;
  const secret = process.env.PORTONE_API_SECRET;
  if (!secret) throw new PortOneNotConfiguredError();
  cachedClient = PortOne.PortOneClient({ secret });
  return cachedClient;
}
