/**
 * 진로 수업 웹앱 - Google Apps Script 백엔드
 *
 * 배포 방법:
 * 1. 확장 프로그램 > Apps Script 에서 이 코드 붙여넣기
 * 2. 배포 > 새 배포 > 유형: 웹 앱
 *    - 실행 대상: 나
 *    - 액세스 권한이 있는 사용자: 모든 사용자
 * 3. 배포 후 나오는 웹 앱 URL을 프론트엔드에서 사용
 */

const SHEET_ID = '1lo-UDK6S6UofkxaFA4rQmTGsdIYvbJpnzbEbrBsVEcc'; // 스프레드시트 ID로 교체
const STUDENT_DB_SHEET = '학생DB';
const DATA_SHEET = 'DATA';
const ADMIN_ID = 'admin'; // 학생DB 탭에서 이 학번을 관리자 계정으로 취급

// DATA 탭의 컬럼 순서를 여기서 관리 (필드 추가/변경 시 이 배열만 수정)
const DATA_FIELDS = [
  'timestamp',      // 제출일시 (자동)
  'studentId',      // 학번
  'studentName',    // 이름
  // 섹션1: 1학기 되돌아보기
  'bookTitle',
  'bookAuthor',
  'bookReason',
  'presentationSummary',
  'presentationReflection',
  'peerFeedback',
  // 섹션2: 진로 탐색 심화
  'careerGoal',
  'careerChanged',
  'careerChangeReason',
  'careerReason',
  'majorCandidates',
  'wantToKnow',
  // 섹션3: 역량·활동 연계
  'newLearnings',
  'activities',
  'neededSkills',
  // 섹션4: 2학기 계획
  'nextBooks',
  'presentationPreference',
  'growthGoal'
];

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    let result;
    switch (action) {
      case 'login':
        result = handleLogin(body.studentId, body.password);
        break;
      case 'saveData':
        result = handleSaveData(body.studentId, body.data);
        break;
      case 'getData':
        result = handleGetData(body.studentId);
        break;
      case 'adminOverview':
        result = handleAdminOverview(body.studentId, body.password);
        break;

      case 'getMyBooks':  
        result = bookStatus_getMyBooks(body.studentId); 
        break;
      case 'confirmBook': 
        result = bookStatus_confirmBook(body.studentId, body.id, body.title, body.author, body.publisher); 
        break;
      case 'searchBookMeta': 
        result = bookMeta_search(body.title);
        break;
      case 'checkBooksText':   
        result = bookCheck_checkText(body.text); 
        break;
      case 'saveConfirmedBook':
        result = bookCheck_saveConfirmed(
        body.studentId, body.studentName, body.term, body.id,
        body.extractedTitle, body.extractedAuthor,
        body.title, body.author, body.publisher
        );
        break;

      case 'saveReadingLog': 
        result = readingLog_save(body.studentId, body.studentName, body.data); 
        break;
      case 'getReadingLog':  
        result = readingLog_getMine(body.studentId); 
        break;  

      case 'readingLogTodayOverview': 
        result = handleReadingLogTodayOverview(body.studentId, body.password, body.date); 
        break;

      case 'saveInquiry':
        result = saveInquiry_(body);
        break;
      case 'getInquiry':
        result = getInquiry_(body);
        break;

      case 'getGrades':
        result = grades_get(body.studentId, body.password);
        break;

      case 'getSlidesInfo':
        result = slides_info(body.studentId, body.password);
        break;

      case 'getSlides':
        result = slides_get(body.studentId, body.password, body.deck, body.from, body.count);
        break;

      default:
        result = { success: false, message: '알 수 없는 요청입니다.' };
    }

    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      message: '서버 오류: ' + err.message
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// 로그인 검증: 학생DB 탭에서 학번+비밀번호 매칭
function handleLogin(studentId, password) {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(STUDENT_DB_SHEET);
  const values = sheet.getDataRange().getValues(); // [ [학번, 이름, 비밀번호], ... ]

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0]).trim();
    const name = String(row[1]).trim();
    const pw = String(row[2]).trim();

    if (id === String(studentId).trim()) {
      if (pw === String(password).trim()) {
        return {
          success: true,
          studentId: id,
          studentName: name,
          isAdmin: id.toLowerCase() === ADMIN_ID
        };
      } else {
        return { success: false, message: '비밀번호가 일치하지 않습니다.' };
      }
    }
  }
  return { success: false, message: '등록되지 않은 학번입니다.' };
}

// DATA 탭에 새 행 추가 (이력 전체 보관 방식)
function handleSaveData(studentId, data) {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(DATA_SHEET);

  // 헤더가 없으면 자동 생성
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(DATA_FIELDS);
  }

  const row = DATA_FIELDS.map(field => {
    if (field === 'timestamp') {
      return new Date();
    }
    if (field === 'studentId') {
      return studentId;
    }
    return data[field] !== undefined ? data[field] : '';
  });

  sheet.appendRow(row);
  return { success: true, message: '저장되었습니다.' };
}

// 특정 학번의 전체 제출 이력 조회 (최신순 정렬)
function handleGetData(studentId) {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(DATA_SHEET);
  if (sheet.getLastRow() < 2) {
    return { success: true, records: [] };
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const studentIdCol = headers.indexOf('studentId');

  const records = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[studentIdCol]).trim() === String(studentId).trim()) {
      const record = {};
      headers.forEach((h, idx) => {
        record[h] = row[idx];
      });
      records.push(record);
    }
  }

  // 최신 제출이 먼저 오도록 정렬
  records.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return { success: true, records: records };
}

// 관리자 전용: 전체 학생의 제출 현황 (제출 여부, 마지막 제출 시간, 제출 횟수)
function handleAdminOverview(studentId, password) {
  // 관리자 계정인지 먼저 검증
  const loginCheck = handleLogin(studentId, password);
  if (!loginCheck.success || !loginCheck.isAdmin) {
    return { success: false, message: '관리자만 조회할 수 있습니다.' };
  }

  const dbSheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(STUDENT_DB_SHEET);
  const dbValues = dbSheet.getDataRange().getValues(); // [ [학번, 이름, 비밀번호], ... ]

  const dataSheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(DATA_SHEET);
  const stats = {}; // studentId -> { count, lastTimestamp }

  if (dataSheet.getLastRow() >= 2) {
    const dataValues = dataSheet.getDataRange().getValues();
    const headers = dataValues[0];
    const idCol = headers.indexOf('studentId');
    const tsCol = headers.indexOf('timestamp');

    for (let i = 1; i < dataValues.length; i++) {
      const row = dataValues[i];
      const sid = String(row[idCol]).trim();
      const ts = row[tsCol];
      if (!stats[sid]) {
        stats[sid] = { count: 0, lastTimestamp: null };
      }
      stats[sid].count += 1;
      if (!stats[sid].lastTimestamp || new Date(ts) > new Date(stats[sid].lastTimestamp)) {
        stats[sid].lastTimestamp = ts;
      }
    }
  }

  const students = [];
  for (let i = 0; i < dbValues.length; i++) {
    const id = String(dbValues[i][0]).trim();
    const name = String(dbValues[i][1]).trim();
    if (!id || id.toLowerCase() === ADMIN_ID) continue; // 관리자 본인은 목록에서 제외

    const stat = stats[id];
    students.push({
      studentId: id,
      studentName: name,
      submitted: !!stat,
      submissionCount: stat ? stat.count : 0,
      lastSubmitted: stat ? stat.lastTimestamp : null
    });
  }

  // 미제출 학생이 먼저 보이도록 정렬, 그다음 최근 제출순
  students.sort((a, b) => {
    if (a.submitted !== b.submitted) return a.submitted ? 1 : -1;
    if (!a.submitted) return a.studentId.localeCompare(b.studentId);
    return new Date(b.lastSubmitted) - new Date(a.lastSubmitted);
  });

  return { success: true, students: students };
}

// GET 요청도 처리 (선택 - 헬스체크용)
function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok' }))
    .setMimeType(ContentService.MimeType.JSON);
}