# 젠지표류기 B2G 확장 — 기관 교육 관리 프로토타입

> 팀 프로젝트 **젠지표류기**(Z세대 신입사원 회사생활 가이드, B2C)를 공공기관 · 기업의 신입 교육에 쓸 수 있도록 확장한 **개인 기획 프로젝트**입니다.
> 2026.11.25 – 12.11 · 개인 · 서비스 기획 · **가상 데이터 프로토타입** (실제 기관 도입 · 실제 DB 연동 전 단계)

## 왜 B2G?

학습 콘텐츠를 한국산업인력공단 직업기초능력 가이드북 기반으로 만들었기 때문에, 공공 교육 자료와 맞닿은 **기관 교육**으로 연결했습니다.
기존 B2C의 학습 경험은 그대로 두고, 기관이 교육생의 학습 현황과 성과를 관리할 수 있게 구조를 확장했습니다.

## 발견한 문제 → 해결 방안 (기관 도입 가정)

| 문제 | 해결 방안 |
| --- | --- |
| 익명 기록 · 이수 확인 불가 | 식별번호 + PIN 참여 (회원가입 없음, 이름 · 연락처 미수집) |
| AI 평가 오류 · 미이수 위험 | 활동 완료 기준 이수 정책 (점수는 성취도로 분리) |
| 상담 원문 무기한 저장 | 기관 공간 상담 미저장 정책 |

## 기획 문서

| 문서 | 내용 |
| --- | --- |
| [docs/b2g/README.md](docs/b2g/README.md) | 확정 정책 · 기존 구현 분석 · 의사결정 기록 |
| [docs/b2g/10-ia-flows.md](docs/b2g/10-ia-flows.md) | IA · User Flow |
| [docs/b2g/20-functional-spec.md](docs/b2g/20-functional-spec.md) | 기능정의서 · 권한 매트릭스 |
| [docs/b2g/30-data-kpi.md](docs/b2g/30-data-kpi.md) | ERD · KPI 산출 기준 |
| [docs/b2g/40-qa.md](docs/b2g/40-qa.md) | QA 시나리오 · 프로토타입 검증 결과 |
| [docs/b2g/50-exceptions.md](docs/b2g/50-exceptions.md) | 예외 처리 정책 |
| [docs/b2g/60-admin-wireframe.md](docs/b2g/60-admin-wireframe.md) | 관리자 화면설계 |
| [PORTFOLIO.md](PORTFOLIO.md) | 문제 해결 사례 정리 |

## 프로토타입 실행

```bash
npm install
# 실제 DB에 연결되지 않도록 접속 불가 더미 값만 넣는다 (.env.local 을 만들지 않는다)
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:59999 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=dummy-local-key npm run build
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:59999 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=dummy-local-key npx next start -p 3000
```

- 메인(통합 진입): http://localhost:3000/ — [교육 코드로 참여] · [바로 들어가기] · 관리자 모드
- 관리자 데모 계정 (모두 가상): `admin@garam.example` · `viewer@garam.example` · `ops@genz-demo.example` / 비밀번호 `demo1234` / 인증 코드 `123456`
- 교육생 데모: 코드 `K7QM-4XRT` → 식별번호 `GR27-0012` · PIN `482913`
- 모든 기관명 · 교육생 · 이메일은 가상 데이터이며, 데이터는 브라우저에만 저장됩니다.

## 원래 서비스

B2C 팀 프로젝트 소개는 [README_B2C.md](README_B2C.md)를 참고하세요.
