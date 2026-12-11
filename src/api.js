import { APPS_SCRIPT_URL } from './config';

async function callScript(payload) {
  const res = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('서버 요청에 실패했습니다.');
  }
  return res.json();
}

export function login(studentId, password) {
  return callScript({ action: 'login', studentId, password });
}

export function saveData(studentId, data) {
  return callScript({ action: 'saveData', studentId, data });
}

export function getData(studentId) {
  return callScript({ action: 'getData', studentId });
}

export function getAdminOverview(studentId, password) {
  return callScript({ action: 'adminOverview', studentId, password });
}

// 도서 확인: 텍스트(여러 줄/콤마로 여러 권 가능)를 그대로 보내서 도서관 소장 여부 검색
export function checkBooksText(text) {
  return callScript({ action: 'checkBooksText', text });
}

// 도서 확인: 도서관에 없는 책의 확정 제목/저자/출판사 저장 (upsert)
export function saveConfirmedBook(studentId, studentName, term, id, extractedTitle, extractedAuthor, title, author, publisher) {
  return callScript({
    action: 'saveConfirmedBook',
    studentId, studentName, term, id, extractedTitle, extractedAuthor, title, author, publisher,
  });
}

// 도서 확인: 이전에 저장해둔 확정 정보 불러오기 (같은 학생의 신청목록 행)
export function getMyConfirmedBooks(studentId) {
  return callScript({ action: 'getMyBooks', studentId });
}

// 저자·출판사 자동 검색 (카카오 도서 API)
export function searchBookMeta(title) {
  return callScript({ action: 'searchBookMeta', title });
}

// 독서록: 오늘의 독서 기록 저장
export function saveReadingLog(studentId, studentName, data) {
  return callScript({ action: 'saveReadingLog', studentId, studentName, data });
}

// 독서록: 내 독서 기록 목록 불러오기
export function getReadingLog(studentId) {
  return callScript({ action: 'getReadingLog', studentId });
}

// 관리자 전용: 특정 날짜(생략하면 오늘)에 독서록을 기록했는지 학생별 확인
export function getReadingLogToday(studentId, password, date) {
  return callScript({ action: 'readingLogTodayOverview', studentId, password, date });
}
// 탐구 질문 다듬기: 저장 (탐구질문 탭에 새 행 추가)
export function saveInquiry(studentId, studentName, data) {
  return callScript({ action: 'saveInquiry', studentId, studentName, data });
}

// 탐구 질문 다듬기: 내가 저장한 탐구 질문 불러오기
export function getInquiry(studentId) {
  return callScript({ action: 'getInquiry', studentId });
}

// 내 성적 보기 (학번+비밀번호로 본인 확인 후 조회)
export function getGrades(studentId, password) {
  return callScript({ action: 'getGrades', studentId, password });
}

// 특강 자료 보기 (학번+비밀번호로 본인 확인 후 슬라이드 그림 전달)
export function getSlidesInfo(studentId, password) {
  return callScript({ action: 'getSlidesInfo', studentId, password });
}

export function getSlides(studentId, password, deck, from, count) {
  return callScript({ action: 'getSlides', studentId, password, deck, from, count });
}
