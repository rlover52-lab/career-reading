// ============================================================
// 특강 자료 보기 (2026-12-11 예비 고3 특강)
// 슬라이드 그림은 드라이브 비공개 폴더 '진로웹앱 특강자료 (비공개)'에 있음
//   lecture-01.webp ~ lecture-80.webp : 특강 슬라이드
//   workbook-01.webp ~ workbook-04.webp : 워크북
// 자료 출처: 숭신고등학교 진로전담교사 김강석 (CC BY-NC, 비영리·출처 표시)
//
// 1) 이 내용을 Apps Script에 새 파일(slides)로 붙여넣기
// 2) Code.gs의 switch문, default: 바로 위에 아래 6줄 추가
//
//      case 'getSlidesInfo':
//        result = slides_info(body.studentId, body.password);
//        break;
//      case 'getSlides':
//        result = slides_get(body.studentId, body.password, body.deck, body.from, body.count);
//        break;
//
// 3) 편집기 위쪽에서 함수 slides_test 를 골라 ▶실행 → 권한 허용 (드라이브 읽기 권한이 새로 필요)
// 4) 배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포
// 자료를 닫으려면 SLIDES_OPEN을 false로 바꾸고 다시 배포
// ============================================================

const SLIDES_FOLDER_ID = '1Y5Up7WDA95XoHFd9qkSTifR9mGgdSRsp';
const SLIDES_OPEN = true;
const SLIDES_DECKS = ['lecture', 'workbook'];
const SLIDES_MAX_PER_CALL = 4;

function slides_checkLogin_(studentId, password) {
  const db = SpreadsheetApp.openById(SHEET_ID).getSheetByName(STUDENT_DB_SHEET).getDataRange().getValues();
  const id = String(studentId).trim();
  const pw = String(password).trim();
  const samePw = (v) => String(v).trim() === pw || (/^\d+$/.test(pw) && v !== '' && Number(v) === Number(pw));
  return db.some((r) => String(r[0]).trim() === id && samePw(r[2]));
}

// 파일 이름 → 파일 ID 목록 (6시간 캐시)
function slides_index_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('slides_index_v1');
  if (hit) return JSON.parse(hit);
  const index = {};
  const files = DriveApp.getFolderById(SLIDES_FOLDER_ID).getFiles();
  while (files.hasNext()) {
    const f = files.next();
    index[f.getName()] = f.getId();
  }
  cache.put('slides_index_v1', JSON.stringify(index), 21600);
  return index;
}

function slides_name_(deck, n) {
  return deck + '-' + (n < 10 ? '0' + n : String(n)) + '.webp';
}

function slides_info(studentId, password) {
  if (!SLIDES_OPEN) return { success: false, message: '지금은 특강 자료를 볼 수 없어요.' };
  if (!slides_checkLogin_(studentId, password)) {
    return { success: false, message: '학번 또는 비밀번호가 맞지 않습니다. 다시 로그인해 주세요.' };
  }
  const index = slides_index_();
  const counts = {};
  SLIDES_DECKS.forEach((deck) => {
    counts[deck] = Object.keys(index).filter((k) => k.indexOf(deck + '-') === 0).length;
  });
  return { success: true, counts: counts };
}

function slides_get(studentId, password, deck, from, count) {
  if (!SLIDES_OPEN) return { success: false, message: '지금은 특강 자료를 볼 수 없어요.' };
  if (SLIDES_DECKS.indexOf(deck) < 0) return { success: false, message: '알 수 없는 자료예요.' };
  if (!slides_checkLogin_(studentId, password)) {
    return { success: false, message: '학번 또는 비밀번호가 맞지 않습니다. 다시 로그인해 주세요.' };
  }
  const index = slides_index_();
  const start = Math.max(1, Number(from) || 1);
  const n = Math.min(SLIDES_MAX_PER_CALL, Math.max(1, Number(count) || 1));
  const images = [];
  for (let i = start; i < start + n; i++) {
    const id = index[slides_name_(deck, i)];
    if (!id) break;
    const bytes = DriveApp.getFileById(id).getBlob().getBytes();
    images.push({ page: i, data: 'data:image/webp;base64,' + Utilities.base64Encode(bytes) });
  }
  return { success: true, deck: deck, images: images };
}

// 권한 허용용 — 편집기에서 한 번 실행 (학생 비밀번호 없이 폴더만 확인)
function slides_test() {
  CacheService.getScriptCache().remove('slides_index_v1');
  const index = slides_index_();
  Logger.log('그림 수: ' + Object.keys(index).length + '장 (84장이면 정상)');
}
