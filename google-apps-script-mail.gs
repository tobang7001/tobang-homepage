/**
 * (주)토방건설 홈페이지 세컨 Gmail 자동 발송 스크립트 (Google Apps Script)
 * ----------------------------------------------------------------------
 * [설치 방법]
 * 1. 토방건설 세컨 Gmail 계정으로 로그인한 상태에서 https://script.google.com 접속
 * 2. [새 프로젝트] 클릭 후 기본 코드를 모두 지우고 이 파일 내용을 그대로 붙여넣기
 * 3. 상단 [저장] 후, 함수 선택 드롭다운에서 `testMailSend` 선택 -> [실행]
 *    (최초 1회 Google 권한 승인 창이 뜨면 허용해 주세요)
 * 4. 우측 상단 [배포] -> [새 배포] -> 유형: [웹 앱]
 *    - 다음 사용자 권한으로 실행: 나(세컨 Gmail 계정)
 *    - 액세스 권한이 있는 사용자: 모든 사용자
 *    -> [배포] 클릭 후 나온 웹 앱 URL(https://script.google.com/macros/s/.../exec) 복사
 * 5. 홈페이지의 `assets/js/main.js` 맨 위 `GAS_MAIL_ENDPOINT_URL = ""` 에 붙여넣기
 */

const RECIPIENT_EMAIL = "tobang7001@naver.com";

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: "EMPTY_BODY" });
    }

    const data = JSON.parse(e.postData.contents);
    const subject = String(data.subject || "").trim();
    const body = String(data.body || "").trim();
    if (!subject || !body) {
      return jsonResponse({ ok: false, error: "MISSING_FIELDS" });
    }

    const options = {
      name: "(주)토방건설 홈페이지"
    };

    const replyTo = String(data.replyTo || "").trim();
    if (replyTo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) {
      options.replyTo = replyTo;
    }

    if (data.attachment && data.attachment.base64 && data.attachment.name) {
      const bytes = Utilities.base64Decode(data.attachment.base64);
      const mimeType = data.attachment.mimeType || "application/octet-stream";
      const blob = Utilities.newBlob(bytes, mimeType, String(data.attachment.name));
      options.attachments = [blob];
    }

    GmailApp.sendEmail(RECIPIENT_EMAIL, subject, body, options);
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doGet() {
  return jsonResponse({ ok: true, service: "tobang-homepage-mailer" });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * 최초 권한 승인 및 테스트 발송용 함수 (Apps Script 편집기에서 직접 실행)
 */
function testMailSend() {
  GmailApp.sendEmail(
    RECIPIENT_EMAIL,
    "[(주)토방건설] 세컨 Gmail 자동 발송 연동 테스트",
    "이 메일이 도착했다면 세컨 Gmail 자동 발송 스크립트가 정상 연결된 것입니다.",
    { name: "(주)토방건설 홈페이지" }
  );
}
