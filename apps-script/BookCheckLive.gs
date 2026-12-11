/**
 * 학생 실시간 도서 확인 - "2학기에 읽고 싶은 책" 칸을 그대로 검색
 * -------------------------------------------------
 * 선생님이 도서목록 탭을 추출/검토/검색하는 기존 3단계(BookRequestHelper.gs) 없이,
 * 학생이 진로 기록 폼에 직접 쓴 책으로 바로 read365 검색을 합니다.
 *
 * 이 파일은 BookRequestHelper.gs에 이미 있는 함수들(BR_splitCell, BR_parseLine,
 * BR_searchBook, BR_CONFIG, BR_REQ_COL)을 그대로 재사용합니다.
 * → 반드시 BookRequestHelper.gs와 같은 Apps Script 프로젝트 안에 있어야 합니다.
 *
 * doPost 안 액션 분기에 아래 두 줄을 추가하세요 (변수명은 실제 코드에 맞게, 예: body):
 *   case 'checkBooksText':   result = bookCheck_checkText(body.text); break;
 *   case 'saveConfirmedBook':
 *     result = bookCheck_saveConfirmed(
 *       body.studentId, body.studentName, body.term, body.id,
 *       body.extractedTitle, body.extractedAuthor,
 *       body.title, body.author, body.publisher
 *     );
 *     break;
 */

// 학생이 쓴 텍스트(여러 줄/콤마로 여러 권 가능)를 그대로 읽어서
// 한 줄씩 도서관에 있는지 검색
// 반환: { success: true, results: [{ input, title, author, statusLabel, detail }] }
function bookCheck_checkText(rawText) {
  var lines = BR_splitCell(rawText); // BookRequestHelper.gs 재사용 (줄바꿈/콤마 분리, 번호매김 제거 등)

  var results = lines.map(function (line) {
    var parsed = BR_parseLine(line); // BookRequestHelper.gs 재사용 ("제목(저자)" 분리)
    if (!parsed.title) return null;

    try {
      var r = BR_searchBook(parsed.title, parsed.author); // BookRequestHelper.gs 재사용 (read365 검색)
      return {
        input: line,
        title: parsed.title,
        author: parsed.author,
        statusLabel: r.statusLabel,
        detail: r.detail
      };
    } catch (e) {
      return {
        input: line,
        title: parsed.title,
        author: parsed.author,
        statusLabel: '검색 오류: ' + e.message,
        detail: ''
      };
    }
  }).filter(Boolean);

  return { success: true, results: results };
}

// 도서관에 없는 책의 확정 정보(제목/저자/출판사)를 학생이 직접 입력해서 저장
// "신청목록" 탭에 같은 id가 있으면 덮어쓰고, 없으면 새로 추가 (upsert)
// -> 기존 "나의 도서 현황" 페이지(bookStatus_getMyBooks)와 같은 탭/형식을 그대로 씁니다.
function bookCheck_saveConfirmed(studentId, studentName, term, id, extractedTitle, extractedAuthor, title, author, publisher) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(BR_CONFIG.REQUEST_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(BR_CONFIG.REQUEST_SHEET);
    sheet.appendRow(['ID', '번호', '이름', '학기', '추출된 도서명', '추정 저자', '확정 제목', '확정 저자', '확정 출판사', '확인여부', '확인일시']);
    sheet.setFrozenRows(1);
  }

  var lastRow = sheet.getLastRow();
  var rowNum = -1;
  if (lastRow >= 2) {
    var ids = sheet.getRange(2, BR_REQ_COL.ID, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) { rowNum = i + 2; break; }
    }
  }

  var rowValues = [id, studentId, studentName, term, extractedTitle, extractedAuthor, title || '', author || '', publisher || '', true, new Date()];
  if (rowNum === -1) {
    sheet.appendRow(rowValues);
  } else {
    sheet.getRange(rowNum, 1, 1, rowValues.length).setValues([rowValues]);
  }
  return { success: true };
}
