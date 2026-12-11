/**
 * 도서 신청 도우미 - "도서목록" 탭 연동판 (저자 분리 버전)
 * -------------------------------------------------
 * 기존 진로독서 웹앱 백엔드 시트에 추가하는 스크립트입니다.
 *
 * 대상 탭: "도서목록"  (A=번호, B=이름, C=1학기, D=2학기)
 * 1학기/2학기 칸의 텍스트가 단순 제목이 아니라 문장형이거나
 * 한 칸에 번호매김으로 여러 권이 적혀 있거나, "제목(저자)"처럼
 * 괄호 안에 저자/출판사가 같이 적혀 있어도 대응합니다.
 *
 * 사용 흐름
 * 1) 메뉴 "📚 도서 신청 도우미 > 1. 도서 후보 추출"
 *    → "도서후보검토" 탭에 셀별로 [도서명 / 추정 저자]를 한 줄씩 뽑아서 정리
 *    → 이 단계에서 잘못 추출된 항목은 "추출된 후보(도서명)"나 "추정 저자" 칸을
 *      직접 수정하거나, "검색대상" 체크박스를 해제해서 걸러내세요.
 *      (괄호 안 내용이 저자가 아니라 그냥 감상평인 경우, "추정 저자" 칸을 비워두면 됩니다)
 * 2) 메뉴 "2. 선택 후보 도서관 검색"
 *    → 체크된 항목만 read365 전자도서관에서 실제 검색.
 *    → 저자가 적혀 있으면 검색된 책들 중 저자가 일치하는지까지 대조해서
 *      🟢소장 확인 / 🟡제목은 있으나 저자 확인 필요 / 🔴신청 추천 으로 판정.
 *      저자가 없으면 검색결과가 정확히 1권일 때만 🟢소장 확인으로 판정하고,
 *      여러 권이 걸리면 🟡비슷한 책이 여러 권 검색됨(직접 확인 필요)으로 표시.
 *      제목이 너무 짧거나 숫자뿐이면(예: "15") 검색 전에 ⚠️로 걸러냄.
 * 3) 메뉴 "3. 신청 목록 정리"
 *    → "신청 추천"으로 판정된 항목만 모아 "신청목록" 탭에 정리
 *    → 이 탭은 진로독서 웹앱의 "나의 도서 현황" 페이지가 그대로 읽고 쓰는 탭입니다.
 *      학생이 로그인해서 자기 책의 정확한 제목/저자/출판사를 직접 입력·확인할 수 있습니다.
 *      (웹앱 연동 방법은 파일 아래쪽 "학생용 도서 현황 페이지 연동 API" 부분 참고)
 *
 * 설치 방법
 * - 이 진로독서 웹앱 백엔드 스프레드시트의 확장 프로그램 > Apps Script 로 들어가서
 *   새 스크립트 파일(예: BookRequestHelper.gs)을 만들고 이 내용을 붙여넣으세요.
 * - 주의: 기존 프로젝트에 이미 onOpen() 함수가 있다면 아래 onOpen()을 그대로 추가하지 말고,
 *   기존 onOpen() 안에 있는 메뉴 체인에 .addItem(...) 세 줄만 합쳐 넣으세요.
 *   (같은 이름의 함수가 두 개 있으면 하나가 무시됩니다.)
 */

var BR_CONFIG = {
  PROV_CODE: 'J10',
  NEIS_CODE: 'J100000556',
  SCHOOL_NAME: '문산제일고등학교 도서실',
  SOURCE_SHEET: '도서목록',
  REVIEW_SHEET: '도서후보검토',
  REQUEST_SHEET: '신청목록'
};

var BR_SEARCH_URL = 'https://read365.edunet.net/alpasq/api/search';

// 한 번 실행할 때 처리할 최대 건수 (너무 많으면 실행시간 제한에 걸릴 수 있어 나눠서 처리)
var BR_MAX_PER_RUN = 150;
// 도서관 서버 호출 사이 대기시간(ms)
var BR_REQUEST_DELAY_MS = 150;

// 도서후보검토 탭 열 번호 (1-base)
var BR_COL = {
  NO: 1, NAME: 2, TERM: 3, ORIGINAL: 4,
  TITLE: 5, AUTHOR: 6, SEARCH_TARGET: 7,
  RESULT: 8, DETAIL: 9
};

// 신청목록 탭 열 번호 (1-base) - 학생용 "도서 현황" 페이지가 이 탭을 직접 읽고 씁니다
var BR_REQ_COL = {
  ID: 1, NO: 2, NAME: 3, TERM: 4,
  EXTRACTED_TITLE: 5, EXTRACTED_AUTHOR: 6,
  CONFIRMED_TITLE: 7, CONFIRMED_AUTHOR: 8, CONFIRMED_PUBLISHER: 9,
  CONFIRMED: 10, CONFIRMED_AT: 11
};

// ====== 메뉴 ======
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📚 도서 신청 도우미')
    .addItem('1. 도서 후보 추출', 'BR_extractCandidates')
    .addItem('2. 선택 후보 도서관 검색', 'BR_runSearch')
    .addItem('3. 신청 목록 정리', 'BR_buildRequestList')
    .addToUi();
}

// ====== 1단계: "도서목록" 탭 → 후보 추출 ======
function BR_extractCandidates() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var src = ss.getSheetByName(BR_CONFIG.SOURCE_SHEET);
  if (!src) throw new Error('"' + BR_CONFIG.SOURCE_SHEET + '" 탭을 찾을 수 없습니다.');

  var data = src.getDataRange().getValues();
  var rows = [];
  // 1행은 헤더로 보고 2행부터 처리
  for (var i = 1; i < data.length; i++) {
    var no = data[i][0];
    var name = data[i][1];
    if (!no && !name) continue;
    BR_pushCandidates(rows, no, name, '1학기', data[i][2]);
    BR_pushCandidates(rows, no, name, '2학기', data[i][3]);
  }

  var review = ss.getSheetByName(BR_CONFIG.REVIEW_SHEET);
  if (review) ss.deleteSheet(review);
  review = ss.insertSheet(BR_CONFIG.REVIEW_SHEET);
  review.appendRow(['번호', '이름', '학기', '원본텍스트', '추출된 후보(도서명)', '추정 저자(수정가능, 아니면 비우기)', '검색대상', '도서관 검색결과', '매칭 상세']);
  review.setFrozenRows(1);

  if (rows.length > 0) {
    review.getRange(2, BR_COL.NO, rows.length, 6).setValues(rows.map(function (r) {
      return [r.no, r.name, r.term, r.original, r.title, r.author];
    }));
    var checkboxRange = review.getRange(2, BR_COL.SEARCH_TARGET, rows.length, 1);
    checkboxRange.insertCheckboxes();
    checkboxRange.setValue(true);
  }

  review.autoResizeColumns(1, 9);
  SpreadsheetApp.getUi().alert(
    '후보 ' + rows.length + '건을 "' + BR_CONFIG.REVIEW_SHEET + '" 탭에 정리했습니다.\n' +
    '"추정 저자" 칸은 괄호 안 내용을 그대로 옮긴 것이라 감상평 등이 잘못 들어갈 수 있습니다.\n' +
    '검토 후 필요없는 항목은 "검색대상" 체크를 해제하거나 도서명/저자 칸을 직접 수정한 뒤,\n' +
    '메뉴 "2. 선택 후보 도서관 검색"을 실행하세요.'
  );
}

function BR_pushCandidates(rows, no, name, term, cellText) {
  var lines = BR_splitCell(cellText);
  lines.forEach(function (line) {
    var parsed = BR_parseLine(line);
    if (!parsed.title) return;
    rows.push({ no: no, name: name, term: term, original: cellText, title: parsed.title, author: parsed.author });
  });
}

// 셀 하나를 후보 줄(문자열) 배열로 분리
// - 줄바꿈으로 먼저 나누고
// - 각 줄 안에서도 ',' 로 여러 책이 나열된 경우 추가로 분리 (단, 괄호 안의 콤마는 저자 여러 명 표기이므로 무시)
//   예: "딥러닝(사이토 코키), 머신러닝(뮐러, 가이도)" -> ["딥러닝(사이토 코키)", "머신러닝(뮐러, 가이도)"]
function BR_splitCell(cellText) {
  if (cellText === null || cellText === undefined) return [];
  var text = String(cellText).trim();
  if (!text) return [];

  var rawLines = text.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
  var ignoreWords = ['없음', '없다', '-', '모름', '해당없음', '미정'];

  var segments = [];
  rawLines.forEach(function (line) {
    BR_splitTopLevel(line, [',', '，', '、']).forEach(function (seg) {
      segments.push(seg);
    });
  });

  return segments.filter(function (l) { return ignoreWords.indexOf(l) === -1; });
}

// 괄호(소괄호) 안에 있지 않은, 최상위 레벨의 구분자에서만 문자열을 분리
function BR_splitTopLevel(str, delimiters) {
  var parts = [];
  var current = '';
  var depth = 0;
  for (var i = 0; i < str.length; i++) {
    var ch = str.charAt(i);
    if (ch === '(' || ch === '（') {
      depth++;
      current += ch;
    } else if (ch === ')' || ch === '）') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && delimiters.indexOf(ch) !== -1) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

// 한 줄에서 [도서명, 저자(추정)] 분리
// 예: "밑바닥부터 시작하는 딥러닝(사이토 코키)" -> 도서명: 밑바닥부터 시작하는 딥러닝 / 저자: 사이토 코키
// 예: "자라투스트라는 이렇게 말했다(근데 너무 어려울 것 같음)" -> 저자 칸에 코멘트가 들어감 (검토 단계에서 직접 지우면 됨)
function BR_parseLine(line) {
  var s = line;
  s = s.replace(/^\s*\d+[.)]\s*/, '');                                 // 앞 번호매김 제거: "1. " "1) "
  s = s.replace(/^[《「『'"]\s*/, '').replace(/\s*[》」』'"]$/, '');     // 앞뒤 인용부호 제거
  s = s.trim();

  var author = '';
  var m = s.match(/^(.*?)\s*\(([^()]*)\)\s*$/); // 맨 끝 괄호 하나만 저자/코멘트 후보로 분리
  if (m && m[1].trim()) {
    s = m[1].trim();
    author = m[2].trim();
  }
  return { title: s.trim(), author: author };
}

// ====== 2단계: 검색 실행 ======
function BR_runSearch() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var review = ss.getSheetByName(BR_CONFIG.REVIEW_SHEET);
  if (!review) throw new Error('먼저 "1. 도서 후보 추출"을 실행하세요.');

  var lastRow = review.getLastRow();
  if (lastRow < 2) { SpreadsheetApp.getUi().alert('검토할 항목이 없습니다.'); return; }

  var range = review.getRange(2, 1, lastRow - 1, 9);
  var values = range.getValues();

  // 처리 대상(체크됨 + 도서명 있음 + 아직 결과 없음) 개수를 먼저 파악
  var pending = [];
  for (var j = 0; j < values.length; j++) {
    var r = values[j];
    var t = String(r[BR_COL.TITLE - 1] || '').trim();
    var c = r[BR_COL.SEARCH_TARGET - 1];
    var done = String(r[BR_COL.RESULT - 1] || '').trim();
    if (t && c && !done) pending.push(j);
  }

  if (pending.length === 0) {
    SpreadsheetApp.getUi().alert('검색할 항목이 없습니다. (이미 다 처리됐거나, 체크된 항목이 없습니다)');
    return;
  }

  var todo = pending.slice(0, BR_MAX_PER_RUN);
  var processed = 0;

  for (var k = 0; k < todo.length; k++) {
    var i = todo[k];
    var row = values[i];
    var title = String(row[BR_COL.TITLE - 1] || '').trim();
    var author = String(row[BR_COL.AUTHOR - 1] || '').trim();

    try {
      var result = BR_searchBook(title, author);
      review.getRange(2 + i, BR_COL.RESULT).setValue(result.statusLabel);
      review.getRange(2 + i, BR_COL.DETAIL).setValue(result.detail);
    } catch (e) {
      review.getRange(2 + i, BR_COL.RESULT).setValue('검색 오류: ' + e.message);
    }
    processed++;

    if (processed % 10 === 0 || k === todo.length - 1) {
      ss.toast(processed + ' / ' + todo.length + '건 처리 중...', '도서 신청 도우미', 3);
    }
    Utilities.sleep(BR_REQUEST_DELAY_MS);
  }

  var remaining = pending.length - processed;
  var msg = processed + '건을 검색했습니다.';
  if (remaining > 0) {
    msg += '\n\n남은 ' + remaining + '건은 한 번에 처리하기엔 많아서 남겨뒀습니다.\n메뉴 "2. 선택 후보 도서관 검색"을 다시 실행하면 이어서 처리됩니다.';
  }
  SpreadsheetApp.getUi().alert(msg);
}

// 검색하기에 너무 짧거나 모호한 제목인지 판단 (예: "15", "ㅇ", 숫자만 있는 경우)
// -> 이런 입력은 아무 책이나 걸려서 잘못된 "소장 확인"을 만들 수 있으므로 검색 전에 걸러냄
function BR_isTooVagueTitle(title) {
  var t = String(title || '').trim();
  if (t.length < 2) return true;
  if (/^[0-9\s]+$/.test(t)) return true; // 숫자로만 이루어짐 (예: "15", "1 2")
  return false;
}

function BR_searchBook(title, author) {
  if (BR_isTooVagueTitle(title)) {
    return {
      statusLabel: '⚠️ 제목을 다시 확인해주세요 (너무 짧거나 모호함)',
      detail: ''
    };
  }

  var payload = {
    searchKeyword: title,
    page: 1,
    display: 5,
    neisCode: [BR_CONFIG.NEIS_CODE],
    provCode: BR_CONFIG.PROV_CODE,
    schoolName: BR_CONFIG.SCHOOL_NAME,
    coverYn: 'N',
    facet: 'Y'
  };
  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  var resp = UrlFetchApp.fetch(BR_SEARCH_URL, options);
  if (resp.getResponseCode() !== 200) throw new Error('HTTP ' + resp.getResponseCode());

  var json = JSON.parse(resp.getContentText());
  if (json.status !== 'OK') throw new Error(json.message || '알 수 없는 오류');

  var data = json.data || {};
  var totalCount = data.totalCount || 0;
  var bookList = (data.bookList || []).slice(0, 5);

  var toDetail = function (list) {
    return list.map(function (b) {
      return b.title + ' / ' + b.author + ' (' + b.publisher + ', ' + b.pubYear + ') 청구기호:' + b.callNo;
    }).join('\n');
  };

  if (totalCount === 0) {
    return { statusLabel: '🔴 신청 추천 (검색결과 없음)', detail: '' };
  }

  if (author) {
    var subAuthors = author.split(/[,，、;]/)
      .map(function (a) { return a.replace(/\s/g, ''); })
      .filter(Boolean);
    var matched = bookList.filter(function (b) {
      if (!b.author) return false;
      var bAuthor = b.author.replace(/\s/g, '');
      return subAuthors.some(function (sa) { return bAuthor.indexOf(sa) !== -1; });
    });
    if (matched.length > 0) {
      return { statusLabel: '🟢 소장 확인 (신청 불필요)', detail: toDetail(matched) };
    }
    return { statusLabel: '🟡 제목은 있으나 저자 확인 필요', detail: toDetail(bookList.slice(0, 3)) };
  }

  // 저자 정보가 없어서 대조할 수 없는 경우: 검색 결과가 정확히 1권일 때만 확실하게 "소장 확인"으로 판정.
  // 여러 권이 걸리면(예: 제목 일부만 일치하는 다른 책들) 자동으로 "있음"이라 단정하지 않고,
  // 학생이 실제로 찾는 책이 맞는지 아래 상세 목록을 보고 직접 확인하도록 안내함.
  if (totalCount === 1) {
    return { statusLabel: '🟢 소장 확인 (신청 불필요)', detail: toDetail(bookList.slice(0, 3)) };
  }
  return {
    statusLabel: '🟡 비슷한 책이 여러 권 검색됨 — 내가 찾는 책이 맞는지 확인해주세요',
    detail: toDetail(bookList.slice(0, 3))
  };
}

// ====== 3단계: 신청 목록 정리 ======
// 주의: 이 탭은 학생용 "도서 현황" 페이지가 직접 읽고 쓰는 탭입니다.
// 다시 실행해도 학생이 이미 입력해둔 확정 정보(확정 제목/저자/출판사/확인여부)는
// 같은 ID를 가진 행이면 보존됩니다. (같은 학생·학기 내 순서가 바뀌지 않는 한 ID는 유지됨)
function BR_buildRequestList() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var review = ss.getSheetByName(BR_CONFIG.REVIEW_SHEET);
  if (!review) throw new Error('먼저 앞 단계를 실행하세요.');

  var lastRow = review.getLastRow();
  var values = lastRow >= 2 ? review.getRange(2, 1, lastRow - 1, 9).getValues() : [];

  var need = values.filter(function (r) {
    return String(r[BR_COL.RESULT - 1] || '').indexOf('신청 추천') !== -1;
  });

  // 기존에 저장돼 있던 학생 확정 정보를 ID 기준으로 백업
  var existing = {};
  var out = ss.getSheetByName(BR_CONFIG.REQUEST_SHEET);
  if (out) {
    var oldLast = out.getLastRow();
    if (oldLast >= 2) {
      var oldValues = out.getRange(2, 1, oldLast - 1, 11).getValues();
      oldValues.forEach(function (r) {
        var id = r[BR_REQ_COL.ID - 1];
        if (!id) return;
        existing[id] = {
          confirmedTitle: r[BR_REQ_COL.CONFIRMED_TITLE - 1],
          confirmedAuthor: r[BR_REQ_COL.CONFIRMED_AUTHOR - 1],
          confirmedPublisher: r[BR_REQ_COL.CONFIRMED_PUBLISHER - 1],
          confirmed: r[BR_REQ_COL.CONFIRMED - 1],
          confirmedAt: r[BR_REQ_COL.CONFIRMED_AT - 1]
        };
      });
    }
    ss.deleteSheet(out);
  }

  out = ss.insertSheet(BR_CONFIG.REQUEST_SHEET);
  out.appendRow(['ID', '번호', '이름', '학기', '추출된 도서명', '추정 저자', '확정 제목', '확정 저자', '확정 출판사', '확인여부', '확인일시']);
  out.setFrozenRows(1);

  var seqMap = {};
  var rows = need.map(function (r) {
    var no = r[BR_COL.NO - 1];
    var term = r[BR_COL.TERM - 1];
    var key = no + '_' + term;
    seqMap[key] = (seqMap[key] || 0) + 1;
    var id = key + '_' + seqMap[key];
    var prev = existing[id] || {};
    return [
      id, no, r[BR_COL.NAME - 1], term,
      r[BR_COL.TITLE - 1], r[BR_COL.AUTHOR - 1],
      prev.confirmedTitle || '', prev.confirmedAuthor || '', prev.confirmedPublisher || '',
      prev.confirmed || false, prev.confirmedAt || ''
    ];
  });

  if (rows.length > 0) {
    out.getRange(2, 1, rows.length, 11).setValues(rows);
    out.getRange(2, BR_REQ_COL.CONFIRMED, rows.length, 1).insertCheckboxes();
  }
  out.autoResizeColumns(1, 11);

  var carriedOver = rows.filter(function (r) { return r[BR_REQ_COL.CONFIRMED - 1]; }).length;
  SpreadsheetApp.getUi().alert(
    '확인 대상 ' + rows.length + '건을 "' + BR_CONFIG.REQUEST_SHEET + '" 탭에 정리했습니다.' +
    (carriedOver > 0 ? ('\n(이 중 ' + carriedOver + '건은 학생이 이미 입력해둔 정보를 그대로 유지했습니다)') : '')
  );
}

// ====== 학생용 "도서 현황" 페이지 연동 API ======
// 기존 진로독서 웹앱의 doPost() 안 액션 분기(switch)에 아래 두 case를 추가하세요.
//   case 'getMyBooks':  result = bookStatus_getMyBooks(payload.studentId); break;
//   case 'confirmBook': result = bookStatus_confirmBook(payload.studentId, payload.id, payload.title, payload.author, payload.publisher); break;
// (반환값은 기존 login/getData 등과 같은 방식으로 JSON 응답에 그대로 담아 보내면 됩니다)

// 학생 본인(studentId=번호)의 확인 대상 도서 목록 조회
function bookStatus_getMyBooks(studentId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(BR_CONFIG.REQUEST_SHEET);
  if (!sheet) return { success: true, books: [] };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: true, books: [] };

  var values = sheet.getRange(2, 1, lastRow - 1, 11).getValues();
  var books = values
    .filter(function (r) { return String(r[BR_REQ_COL.NO - 1]) === String(studentId); })
    .map(function (r) {
      return {
        id: r[BR_REQ_COL.ID - 1],
        term: r[BR_REQ_COL.TERM - 1],
        extractedTitle: r[BR_REQ_COL.EXTRACTED_TITLE - 1],
        extractedAuthor: r[BR_REQ_COL.EXTRACTED_AUTHOR - 1],
        confirmedTitle: r[BR_REQ_COL.CONFIRMED_TITLE - 1],
        confirmedAuthor: r[BR_REQ_COL.CONFIRMED_AUTHOR - 1],
        confirmedPublisher: r[BR_REQ_COL.CONFIRMED_PUBLISHER - 1],
        confirmed: !!r[BR_REQ_COL.CONFIRMED - 1]
      };
    });

  return { success: true, books: books };
}

// 학생이 책 한 권의 제목/저자/출판사를 입력·저장
function bookStatus_confirmBook(studentId, id, title, author, publisher) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(BR_CONFIG.REQUEST_SHEET);
  if (!sheet) return { success: false, message: '목록을 찾을 수 없습니다.' };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: false, message: '목록이 비어 있습니다.' };

  var values = sheet.getRange(2, 1, lastRow - 1, 11).getValues();
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (String(r[BR_REQ_COL.ID - 1]) === String(id) && String(r[BR_REQ_COL.NO - 1]) === String(studentId)) {
      var rowNum = 2 + i;
      sheet.getRange(rowNum, BR_REQ_COL.CONFIRMED_TITLE).setValue(title || '');
      sheet.getRange(rowNum, BR_REQ_COL.CONFIRMED_AUTHOR).setValue(author || '');
      sheet.getRange(rowNum, BR_REQ_COL.CONFIRMED_PUBLISHER).setValue(publisher || '');
      sheet.getRange(rowNum, BR_REQ_COL.CONFIRMED).setValue(true);
      sheet.getRange(rowNum, BR_REQ_COL.CONFIRMED_AT).setValue(new Date());
      return { success: true };
    }
  }
  return { success: false, message: '해당 항목을 찾을 수 없습니다. 목록을 새로고침해보세요.' };
}