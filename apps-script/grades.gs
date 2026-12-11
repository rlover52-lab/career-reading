// ============================================================
// 내 성적 보기 (2026-12-11 진로 수업: 예비 고3 워크북용)
// 1) 이 내용을 Apps Script에 새 파일(grades)로 붙여넣기
// 2) Code.gs의 switch문, default: 바로 위에 아래 3줄 추가
//
//      case 'getGrades':
//        result = grades_get(body.studentId, body.password);
//        break;
//
// 3) 배포 > 배포 관리 > 연필 > 버전: 새 버전 > 배포
// 수업이 끝나면 GRADES_OPEN을 false로 바꾸고 다시 배포하면 성적 조회가 닫힙니다.
// ============================================================

const GRADES_SHEET_ID = '1sNtgSqFPGZpHuvSzIVyh7Joke-Y4fvc-gCBISoYC6fs'; // 2-6 성적 (진로 웹앱용, 비공개)
const GRADES_OPEN = true;

function grades_get(studentId, password) {
  if (!GRADES_OPEN) return { success: false, message: '지금은 성적 조회 기간이 아니에요.' };

  // 학번 + 비밀번호를 학생DB에서 다시 확인 (본인 것만 볼 수 있게)
  const db = SpreadsheetApp.openById(SHEET_ID).getSheetByName(STUDENT_DB_SHEET).getDataRange().getValues();
  const id = String(studentId).trim();
  const pw = String(password).trim();
  // 0202 같은 비밀번호가 시트에서 숫자 202로 저장된 경우도 맞게 처리
  const samePw = (v) => String(v).trim() === pw || (/^\d+$/.test(pw) && v !== '' && Number(v) === Number(pw));
  const ok = db.some((r) => String(r[0]).trim() === id && samePw(r[2]));
  if (!ok) return { success: false, message: '학번 또는 비밀번호가 맞지 않습니다. 다시 로그인해 주세요.' };

  const rows = SpreadsheetApp.openById(GRADES_SHEET_ID).getSheets()[0].getDataRange().getValues();
  const row = rows.find((r) => String(r[0]).trim() === id);
  if (!row) return { success: false, message: '등록된 성적이 없어요. 선생님께 말씀해 주세요.' };
  return { success: true, grades: JSON.parse(row[1]) };
}
