/**
 * 주간 독서 기록("독서록") - 학생이 일주일에 한 번, 읽고 있는 책에 대해
 * 간단히 기록하는 활동지 페이지의 백엔드입니다.
 * -------------------------------------------------
 * 대상 탭: "독서록" (처음 저장할 때 자동으로 만들어집니다. 미리 만들어둘 필요 없음)
 * 열 구성: 타임스탬프 / 학번 / 이름 / 날짜 / 책 제목 / 읽은 페이지 /
 *          오늘의 감상 / 인상 깊은 문장·구절 / 궁금한 점·질문 / 재미 별점(1~5)
 *
 * 설치 방법
 * - 진로독서 웹앱 백엔드 스프레드시트의 Apps Script 편집기에서
 *   새 스크립트 파일(예: ReadingLogApi.gs)을 만들고 이 내용을 붙여넣으세요.
 * - doPost 안의 액션 분기(switch)에 아래 세 줄을 추가하세요 (실제 변수명이 body라면):
 *     case 'saveReadingLog': result = readingLog_save(body.studentId, body.studentName, body.data); break;
 *     case 'getReadingLog':  result = readingLog_getMine(body.studentId); break;
 *     case 'readingLogTodayOverview': result = handleReadingLogTodayOverview(body.studentId, body.password, body.date); break;
 * - 관리자용 함수(handleReadingLogTodayOverview)는 기존 Code.gs에 있는
 *   STUDENT_DB_SHEET, ADMIN_ID, handleLogin(...)을 그대로 재사용합니다.
 *   (같은 Apps Script 프로젝트 안에 있으면 파일이 달라도 전역으로 공유됩니다)
 */

var RL_SHEET_NAME = '독서록';
var RL_COL = {
  TIMESTAMP: 1, STUDENT_ID: 2, STUDENT_NAME: 3, DATE: 4,
  TITLE: 5, PAGE: 6, IMPRESSION: 7, QUOTE: 8, QUESTION: 9, RATING: 10
};

function RL_getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(RL_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(RL_SHEET_NAME);
    sheet.appendRow([
      '타임스탬프', '학번', '이름', '날짜', '책 제목', '읽은 페이지',
      '오늘의 감상', '인상 깊은 문장/구절', '궁금한 점/질문', '재미 별점(1~5)'
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// 학생이 오늘의 독서 기록을 저장 (매번 새 줄로 추가 - 수정/삭제는 지원하지 않음)
function readingLog_save(studentId, studentName, data) {
  data = data || {};

  var title = String(data.title || '').trim();
  if (!title) return { success: false, message: '책 제목을 입력해주세요.' };

  var page = Number(data.page);
  if (data.page === undefined || data.page === null || data.page === '' || isNaN(page) || page < 0) {
    return { success: false, message: '읽은 페이지를 숫자로 입력해주세요.' };
  }

  var impression = String(data.impression || '').trim();
  if (!impression) return { success: false, message: '오늘의 감상을 입력해주세요.' };

  var sheet = RL_getSheet_();
  var now = new Date();
  var dateStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');

  sheet.appendRow([
    now, studentId, studentName, dateStr,
    title, page, impression,
    String(data.quote || '').trim(),
    String(data.question || '').trim(),
    data.rating ? Number(data.rating) : ''
  ]);

  return { success: true };
}

// 학생 본인의 독서 기록을 오래된 순으로 반환
// (프론트에서 최신순으로 뒤집어 보여주고, 지난 기록 대비 읽은 분량도 계산합니다)
function readingLog_getMine(studentId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(RL_SHEET_NAME);
  if (!sheet) return { success: true, records: [] };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: true, records: [] };

  var values = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
  var records = values
    .filter(function (r) { return String(r[RL_COL.STUDENT_ID - 1]) === String(studentId); })
    .map(function (r) {
      return {
        timestamp: r[RL_COL.TIMESTAMP - 1],
        date: r[RL_COL.DATE - 1],
        title: r[RL_COL.TITLE - 1],
        page: r[RL_COL.PAGE - 1],
        impression: r[RL_COL.IMPRESSION - 1],
        quote: r[RL_COL.QUOTE - 1],
        question: r[RL_COL.QUESTION - 1],
        rating: r[RL_COL.RATING - 1]
      };
    });

  records.sort(function (a, b) { return new Date(a.timestamp) - new Date(b.timestamp); });

  return { success: true, records: records };
}

// 관리자 전용: 특정 날짜(기본값 오늘)에 독서록을 기록했는지 학생별로 확인
// dateStr을 안 넘기면 오늘 날짜로 조회. availableDates에는 실제 기록이 있는 날짜 전체 +
// 오늘 날짜를 담아서 반환 -> 프론트에서 이 목록으로 날짜 선택 드롭다운을 만듦
// (STUDENT_DB_SHEET / ADMIN_ID / handleLogin은 Code.gs에 이미 있는 것을 그대로 씀)
function handleReadingLogTodayOverview(studentId, password, dateStr) {
  var loginCheck = handleLogin(studentId, password);
  if (!loginCheck.success || !loginCheck.isAdmin) {
    return { success: false, message: '관리자만 조회할 수 있습니다.' };
  }

  // 스프레드시트를 한 번만 열어서 재사용 (열 때마다 시간이 걸려서, 여러 번 여는 걸 피함)
  var ss = SpreadsheetApp.openById(SHEET_ID);

  var dbSheet = ss.getSheetByName(STUDENT_DB_SHEET);
  var dbValues = dbSheet.getDataRange().getValues(); // [ [학번, 이름, 비밀번호], ... ]

  var todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var targetDate = String(dateStr || todayStr);

  var targetEntries = {}; // 학번 -> targetDate에 가장 최근 기록 { title, page, timestamp }
  var allDatesSet = {};
  allDatesSet[todayStr] = true; // 아직 아무도 기록 안 했어도 "오늘"은 항상 선택할 수 있게

  var logSheet = ss.getSheetByName(RL_SHEET_NAME);
  if (logSheet && logSheet.getLastRow() >= 2) {
    var logValues = logSheet.getRange(2, 1, logSheet.getLastRow() - 1, 10).getValues();
    logValues.forEach(function (row) {
      var sid = String(row[RL_COL.STUDENT_ID - 1]).trim();
      // 저장할 때 "yyyy-MM-dd" 문자열을 넣어도, 구글 시트가 자동으로 진짜 날짜 값으로
      // 바꿔서 저장하는 경우가 있어서, 문자열 그대로 비교하면 늘 어긋남.
      // 그래서 셀 값이 문자열이든 날짜든 상관없이 Date로 다시 만들어서 같은 형식으로 재포맷 후 비교.
      var rawDate = row[RL_COL.DATE - 1];
      var rowDateStr = rawDate ? Utilities.formatDate(new Date(rawDate), Session.getScriptTimeZone(), 'yyyy-MM-dd') : '';
      if (!rowDateStr) return;

      allDatesSet[rowDateStr] = true;
      if (rowDateStr !== targetDate) return;

      var ts = row[RL_COL.TIMESTAMP - 1];
      var entry = { title: row[RL_COL.TITLE - 1], page: row[RL_COL.PAGE - 1], timestamp: ts };
      if (!targetEntries[sid] || new Date(ts) > new Date(targetEntries[sid].timestamp)) {
        targetEntries[sid] = entry;
      }
    });
  }

  var availableDates = Object.keys(allDatesSet).sort().reverse(); // 최신 날짜가 먼저 오도록

  var students = [];
  for (var i = 0; i < dbValues.length; i++) {
    var id = String(dbValues[i][0]).trim();
    var name = String(dbValues[i][1]).trim();
    if (!id || id.toLowerCase() === ADMIN_ID) continue; // 관리자 본인은 목록에서 제외

    var entry = targetEntries[id];
    students.push({
      studentId: id,
      studentName: name,
      done: !!entry,
      title: entry ? entry.title : '',
      page: entry ? entry.page : '',
      timestamp: entry ? entry.timestamp : null
    });
  }

  // 그 날짜에 기록 안 한 학생이 먼저 보이도록 정렬, 그다음 학번순
  students.sort(function (a, b) {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return a.studentId.localeCompare(b.studentId);
  });

  return { success: true, date: targetDate, availableDates: availableDates, students: students };
}