# 수어지교 대물팀

[우리들의 조행기 열기](https://fishing-diary.sleepcheul-fishing.workers.dev/)

모임장이 보낸 초대 링크로 입장해 이름과 개인 PIN 6자리를 정하세요. 다음 입장 때도 같은 이름과 PIN을 사용합니다. 초대 링크를 받은 사람은 모든 사진과 글을 볼 수 있습니다.

사진을 최대 30장까지 한꺼번에 선택하면 브라우저가 시간순으로 정리하고 긴 변을 최대 1600픽셀로 줄여 JPEG로 저장합니다. 촬영 일시가 없으면 파일 수정일을 사용합니다. 원본은 기기에 보관하세요. 사진 미리보기를 Cloudflare Workers AI로 분석해 표지와 제목, 본문을 만들고 모임에 자동으로 공유합니다. AI가 응답하지 않으면 기본 문구를 사용합니다. 작성자와 모임장은 표지와 글을 수정하거나 삭제할 수 있습니다.

## 배포

GitHub Pages는 Cloudflare 사이트로 연결합니다. 서비스 코드는 public과 worker.mjs에 있으며 데이터는 Cloudflare D1에 저장합니다. 저장소에 사진이나 접속 코드를 올리지 마세요.

별도 설치 시 npm ci로 도구를 설치하고 Wrangler로 로그인하세요. D1을 생성하고 wrangler.json의 database_id를 변경한 뒤 아래 명령을 실행합니다. KEY는 모임 초대 코드, ADMIN은 관리자 전용 코드입니다. 서로 다른 긴 난수를 사용하고 비공개로 보관하세요.

```sh
npx wrangler d1 execute DB --remote --file schema.sql
npx wrangler deploy
npx wrangler secret put KEY
npx wrangler secret put ADMIN
```

ADMIN은 개인 PIN 검증에도 사용됩니다. 변경하면 기존 회원의 PIN 검증이 실패합니다. 배포 후 루트 index.html의 연결 주소도 변경하세요. 사용량이 무료 한도에 도달하면 저장 또는 AI 처리가 제한될 수 있습니다.

## 토종붕어 명예의 전당

조행기 한 편당 토종붕어 한 마리의 실측 길이와 기록 사진을 등록할 수 있습니다. 회원별 최고 길이를 전체 기간과 출조 연도별로 비교합니다. 동률은 공동 순위이며 조행기를 삭제하면 해당 기록도 사라집니다.

수어지교 붕신대회 결과는 모임장이 따로 관리합니다. 운영 데이터베이스에 최초 설정할 때 아래 명령으로 대회 목록을 준비합니다. 이미 입력한 결과는 유지됩니다.

```sh
npx wrangler d1 execute DB --remote --file tournaments.sql
```

로컬 테스트는 Node.js 24 이상에서 `node records.test.mjs`로 실행합니다.
