// 방울동자 PWA 최소 서비스 워커 (v3.19)
// 결제·주문·사주 리포트·API 응답이 오래된 캐시로 남지 않도록 항상 네트워크를 통과시킨다.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // 기본 네트워크 요청 유지 (PWA 설치 요건 충족용)
});
