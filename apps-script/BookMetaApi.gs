/**
 * 도서 메타정보(저자/출판사) 자동 검색 - 카카오 도서 검색 API 연동
 * -------------------------------------------------
 * 학생이 "나의 도서 현황" 페이지에서 책 제목만 입력하고 검색하면
 * 저자/출판사 후보를 가져와 자동으로 채워주는 기능입니다.
 *
 * 준비물: 카카오 REST API 키 (무료, 승인 대기 없이 즉시 발급)
 * 1) https://developers.kakao.com 접속 → 로그인 → "내 애플리케이션" → 애플리케이션 추가
 * 2) 앱 생성 후 "앱 키" 탭에서 "REST API 키" 복사
 * 3) 이 스프레드시트의 Apps Script 편집기 상단 톱니바퀴(프로젝트 설정) → "스크립트 속성"에서
 *    속성 이름: KAKAO_REST_API_KEY / 값: 방금 복사한 키  로 추가
 *    (코드에 키를 직접 적지 않아도 되도록 이렇게 분리했습니다)
 *
 * 설치 방법
 * - 이 내용을 새 스크립트 파일(예: BookMetaApi.gs)로 추가하세요.
 * - doPost 안의 액션 분기에 아래 한 줄을 추가하세요 (실제 변수명이 body라면):
 *     case 'searchBookMeta': result = bookMeta_search(body.title); break;
 */

var BM_KAKAO_SEARCH_URL = 'https://dapi.kakao.com/v3/search/book';

// 책 제목으로 저자/출판사 후보를 검색
// 반환: { success: true, results: [{ title, author, publisher, isbn, thumbnail }] }
function bookMeta_search(title) {
  var query = String(title || '').trim();
  if (!query) {
    return { success: false, message: '검색할 제목이 없습니다.' };
  }

  var apiKey = PropertiesService.getScriptProperties().getProperty('KAKAO_REST_API_KEY');
  if (!apiKey) {
    return { success: false, message: '카카오 API 키가 설정되지 않았습니다. (스크립트 속성에 KAKAO_REST_API_KEY 필요)' };
  }

  var url = BM_KAKAO_SEARCH_URL + '?target=title&size=5&query=' + encodeURIComponent(query);
  var options = {
    method: 'get',
    headers: { Authorization: 'KakaoAK ' + apiKey },
    muteHttpExceptions: true
  };

  var resp = UrlFetchApp.fetch(url, options);
  var code = resp.getResponseCode();
  if (code !== 200) {
    return { success: false, message: '카카오 검색 API 오류 (HTTP ' + code + ')' };
  }

  var json = JSON.parse(resp.getContentText());
  var documents = json.documents || [];

  var results = documents.map(function (d) {
    return {
      title: d.title || '',
      author: (d.authors || []).join(', '),
      publisher: d.publisher || '',
      isbn: d.isbn || '',
      thumbnail: d.thumbnail || ''
    };
  });

  return { success: true, results: results };
}
