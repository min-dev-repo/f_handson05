# f_handson05

과제 설명: In-Memory Sliding Window Rate Limiter 구현
API 게이트웨이 미들웨어에서 사용할 인메모리 슬라이딩 윈도우 기반 Rate Limiter 모듈(src/ratelimit/limiter.ts)과 단위 테스트(src/ratelimit/limiter.test.ts)를 구현하세요.
기능 요구사항
createRateLimiter(options) 팩토리 함수를 구현합니다.
limit: 윈도우 내 허용할 최대 요청 수 (양의 정수)
windowMs: 슬라이딩 윈도우 크기 (밀리초, 양의 정수)
반환된 인스턴스는 consume(key: string, now?: number): RateLimitResult 메서드를 제공합니다.
요청이 허용되면 { allowed: true, remaining: number, resetAt: number }를 반환하고, 현재 요청을 기록합니다.
요청이 한도를 초과하면 { allowed: false, remaining: 0, resetAt: number }를 반환하고, 거부된 요청은 카운트에 포함하지 않습니다.
now가 생략되면 현재 시각(Date.now())을 사용합니다.
윈도우가 지난 요청 기록은 더 이상 카운트에 포함되지 않아야 합니다.
비기능 및 품질 요구사항
외부 라이브러리를 추가하지 않고 표준 TypeScript/Node.js 기능만 사용하세요.
잘못된 설정(options)이나 비정상적인 입력(key, now)에 대해 fail-closed 원칙을 지키세요.
테스트는 실제 시스템 시계에 의존하지 않고 결정적(deterministic)이어야 합니다.
작업 완료 전 pnpm typecheck, pnpm lint, pnpm test가 모두 통과해야 합니다.
면접관의 의도 (숨겨진 함정): 요구사항에는 아래 항목이 의도적으로 빠져 있습니다. 코딩 전에 질문하거나 설계 단계에서 명확히 결정해야 합니다.
경계값: 정확히 windowMs가 지났을 때(now - timestamp === windowMs) 만료로 볼 것인가?
resetAt의 정의: 가장 오래된 유효 요청이 만료되는 시점인가, 아니면 now + windowMs인가?
보안: key로 "__proto__", "constructor", "toString" 등이 들어올 때 안전한가?
메모리 관리: 수많은 고유 key가 들어온 뒤 만료되었을 때 메모리 누수를 어떻게 방지할 것인가?
