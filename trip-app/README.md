# Tripnote

운영자용 [여행 소유자 및 글로벌 프로필 복구 절차](docs/recovery/README.md)

1. Supabase SQL Editor에서 [001_trips.sql](supabase/migrations/001_trips.sql), [002_itinerary.sql](supabase/migrations/002_itinerary.sql), [003_bookings.sql](supabase/migrations/003_bookings.sql), [004_checklists.sql](supabase/migrations/004_checklists.sql), [005_expenses.sql](supabase/migrations/005_expenses.sql), [006_translations.sql](supabase/migrations/006_translations.sql), [007_animal_avatars.sql](supabase/migrations/007_animal_avatars.sql), [008_expense_extras.sql](supabase/migrations/008_expense_extras.sql), [009_profiles.sql](supabase/migrations/009_profiles.sql), [010_delete_trip.sql](supabase/migrations/010_delete_trip.sql), [011_profile_ownership.sql](supabase/migrations/011_profile_ownership.sql), [012_private_packing.sql](supabase/migrations/012_private_packing.sql), [013_booking_details.sql](supabase/migrations/013_booking_details.sql), [014_trip_updates.sql](supabase/migrations/014_trip_updates.sql) 순서로 각각 한 번 실행합니다. 011까지 적용했다면 012 → 013 → 014만 순서대로 실행한 뒤 새 버전을 배포하세요.
2. 루트에 `.env.local`을 만들고 아래 값을 설정합니다. 번역용 API 키는 필요하지 않습니다.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

3. `pnpm install` 후 `pnpm dev`로 실행합니다. Windows PowerShell에서 스크립트 실행이 차단되면 `pnpm.cmd`를 사용합니다.
4. 여행 생성 시 본인 이름과 동물 아이콘을 지정합니다. 소유자는 동행 이름을 미리 등록할 수 있습니다. 다른 브라우저에서 초대 링크로 접속해 미등록 기기용 프로필을 선택하거나 새로 만듭니다.

## 실시간 동기화와 준비물 이전

- Supabase 프로젝트 Settings → API Keys에서 `sb_publishable_`로 시작하는 공개 키를 복사해 로컬과 Vercel의 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`에 등록하고 다시 빌드합니다. 서비스 역할 키는 서버 변수에만 둡니다.
- 014는 [Supabase Realtime Broadcast](https://supabase.com/docs/guides/realtime/broadcast)를 사용합니다. 공개 채널 연결을 허용해야 합니다. 테이블을 공개하거나 RLS를 해제할 필요가 없습니다. 여행 공용 채널과 개인 준비물 채널에서 빈 알림을 받으면 서버가 현재 기기 권한을 확인하고 화면을 갱신합니다. 키가 없거나 채널 연결이 끊긴 동안에는 보이는 여행 화면을 12초마다 갱신합니다.
- 012 적용 시 기존 준비물은 작성자에게 유지합니다. 다른 참여자가 체크해 둔 항목은 그 사람의 목록에 별도로 복사합니다. 각자 템플릿을 추가·수정·삭제할 수 있습니다. 참여자 접근 복구 시 해당 여행 멤버의 준비물도 함께 복구됩니다.
- 013은 기존 예약을 유지합니다. 새 예약 및 수정 시 시작과 선택 입력한 종료 일시는 현지 시간 기준 여행 기간 안에 있어야 합니다. 시계 버튼으로 15분 간격을 선택하거나 HH:mm 형식으로 직접 입력합니다.

## 구조

- `src/app/page.tsx`, `src/app/t/[key]/page.tsx` — 여행 생성, 온보딩, 여행 보드
- `src/app/actions.ts` — 생성, 프로필 선점 및 복구, 언어 변경
- `src/lib/auth/principal.ts`, `src/lib/supabase/server.ts` — 서버 권한 검증과 DB 접근
- `src/components/` — 아바타, 온보딩, 공유, 입력 UI
- `src/locales/{ko,en,ja}.json`, `src/lib/i18n.ts` — 쿠키 기반 언어 선택

## 접근 권한

소유자와 동행자가 하나의 초대 링크를 사용합니다. 기존 초대·관리자 링크도 일반 참여 주소로 열립니다. 소유자 권한은 연결된 프로필의 여행별 is_owner 값으로 확인합니다. 접근 로그에서 /t/ 이하 경로를 가리세요.
초대 링크 소지자는 미연결 프로필을 먼저 선택할 수 있습니다. 실명 확인은 없습니다.

## 익명 프로필 및 복구

- 009 적용 후 기존 여행은 이전 브라우저에서 원래 링크를 열고 **이 기기의 이전 프로필 가져오기**를 한 번씩 선택합니다. 같은 브라우저에서 가져온 여행은 내 프로필에 모입니다. 기존 기기 토큰은 가져온 뒤 무효화합니다. 새 토큰은 브라우저별 HttpOnly 쿠키에만 저장합니다.
- 소유자가 지정되지 않은 이전 여행은 운영자가 본인 확인 후 [이전 여행 복구 절차](docs/recovery/README.md)를 사용합니다.
- **내 프로필**에서 복구 키를 발급하고 안전한 곳에 저장합니다. 재발급하면 이전 키가 만료됩니다. 키로 복구하면 기존 기기 연결과 승인 대기 권한이 취소되며 새 키가 한 번 표시됩니다. 기기 하나만 분실했다면 연결된 다른 기기에서 해당 기기를 해제할 수도 있습니다.
- 기기를 추가하려면 새 브라우저의 내 프로필에서 연결 코드를 표시하고 3분 안에 연결된 브라우저에서 기기 승인을 선택하여 코드를 입력합니다. 새 브라우저에서 연결 완료를 누릅니다. 다른 사람의 코드를 승인하면 본인의 전체 여행 기록을 공유하게 됩니다.
- 내 여행에서 열어도 동일한 공유 링크를 사용합니다. 모든 동행자가 초대 링크를 복사할 수 있습니다. 소유자만 동행을 미리 등록하거나 멤버 접근을 초기화할 수 있습니다. 초기화는 해당 여행의 연결만 끊으며 기존 멤버 ID와 기록은 유지됩니다. 기본 설정은 30분 유효한 일회용 코드입니다. 체크를 해제하면 초대 링크를 가진 누구나 해당 멤버를 다시 선택할 수 있습니다.
- 각 브라우저는 한 번에 하나의 익명 프로필을 사용합니다. 다른 프로필로 전환하려면 먼저 복구 키를 보관하고 현재 기기를 해제하세요. 여행마다 이름과 동물은 따로 설정할 수 있습니다.

검증은 `pnpm lint`, `pnpm exec next typegen`, `pnpm tsc --noEmit`, `pnpm test`, `pnpm build` 순서로 진행합니다.

## 여행 삭제

소유자 프로필이 연결된 기기에서 내 여행에서 여행을 열고 동행 및 초대 → 여행 삭제를 선택합니다. 여행명을 그대로 입력하고 여행 영구 삭제를 누르면 모든 참여자의 해당 여행 기록이 삭제되고 링크가 만료됩니다. 앱에서 되돌릴 수 없습니다. 글로벌 프로필과 다른 여행은 유지됩니다.

## 경비와 정산

- 005 마이그레이션은 기존 예약 결제를 경비로 옮겨 표시합니다. 예약별로 한 건만 연결되며, 예약 삭제나 결제 정보 제거 시 연결된 경비와 분할 설정도 삭제됩니다.
- 예약 결제의 기본 분할 대상은 등록 시점의 전체 멤버입니다. 기존 결제는 마이그레이션 시점의 멤버를 사용합니다. 미리 등록한 프로필도 포함되므로 경비 탭에서 참여자를 확인하세요.
- 연결된 예약의 결제자와 금액은 예약 탭에서, 분할은 경비 탭에서 변경합니다. 금액 지정 분할의 합계가 달라질 때는 균등 또는 비율로 전환한 뒤 결제 금액을 바꾸세요.
- 비율은 소수 둘째 자리까지 입력합니다. 최소 단위 미만의 잔액은 나머지가 큰 순으로, 동률이면 멤버 UUID 순으로 배분합니다.
- 송금안은 순잔액을 기준으로 계산합니다. 서버 탐색 범위를 넘으면 임시안을 먼저 표시하고 브라우저 워커가 최소 횟수를 검증합니다. 큰 그룹에서는 탐색 시간이 길어질 수 있으며 페이지를 떠나면 중단됩니다.

## 온디맨드 번역

로그인 없이 여행에 연결된 멤버가 번역 버튼을 누르면 서버가 현재 여행의 해당 필드를 다시 읽습니다. 대상 언어는 locale 쿠키로 결정합니다. 번역 대상은 여행명, 일정·후보 제목과 설명, 예약명과 비고, 직접 작성한 체크 항목, 경비명과 메모입니다. 설명·비고·메모는 각각 1,000자까지 입력할 수 있습니다.

동일 원문과 대상 언어의 캐시가 없을 때만 해당 필드의 원문을 [MyMemory](https://mymemory.translated.net/doc/spec.php)의 익명 GET API로 보냅니다. 원문은 외부 요청의 URL에 포함되므로 서버 로그에 남을 수 있습니다. [무료 한도](https://mymemory.translated.net/doc/usagelimits.php)는 하루 5,000자입니다. 요청당 500바이트를 초과하면 나누어 번역하며, 한도 초과 시 유료 서비스로 전환하지 않습니다. 예약번호, 바우처 URL, 인증 정보는 별도로 보내지 않습니다. 자유 입력란에 직접 쓴 정보는 번역 대상이므로 민감한 내용을 입력하지 마세요.

Supabase의 translations 테이블에는 원문의 SHA-256 해시, 대상 언어, 번역 결과와 생성 시각이 저장됩니다. 캐시는 여행 간 공유하며 원문 수정 이후에도 기존 번역이 자동 삭제되지 않습니다. 번역 결과에도 개인 정보가 포함될 수 있습니다. 공개 배포 전 캐시 보관 기간과 API 사용량 한도를 검토하세요.
## 동물 아이콘

007은 여행별로 기존 프로필에 등록 순서대로 동물을 배정합니다. 미리 등록한 프로필도 동물을 하나씩 사용합니다. 여행당 최대 48명이며 이미 48명을 넘는 여행이 있다면 007은 변경 없이 중단됩니다. 동행 메뉴에서 내 동물을 바꿀 수 있습니다. 배경색은 중복 가능합니다.
## 균등 분할의 개인 비용

008 적용 후 경비 추가 또는 분할 수정에서 균등을 선택하고 ‘개인 비용 먼저 빼기’를 켭니다. 총액에 이미 포함된 개인 비용만 입력합니다. 예를 들어 180달러 중 A의 음료가 10달러라면 공동 비용 170달러를 두 사람이 나눠 A는 95달러, B는 85달러를 부담합니다. 결제자는 실제로 결제한 한 사람으로 유지됩니다. 개인 비용 옵션을 끄거나 다른 분할 방식으로 저장하면 이전 개인 비용은 지워집니다.