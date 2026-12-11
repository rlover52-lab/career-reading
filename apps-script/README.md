# Apps Script 백엔드 (보관용 사본)

실제로 실행되는 코드는 '진로독서2학기' 시트에 붙은 Apps Script 프로젝트 **진로독서DB**에 있습니다.
이 폴더는 관리용 사본이라 Vercel 배포와는 관계없습니다. Apps Script를 고치면 여기도 같이 갱신하세요.

| 파일 | 역할 | doPost action |
|---|---|---|
| Code.gs | 상수(SHEET_ID 등), doPost 분기, 로그인·진로기록·관리자 현황 | login, saveData, getData, adminOverview |
| Bookrequesthelper.gs | 도서목록 → 후보 추출 → read365 검색 → 신청목록 (시트 메뉴), 학생 도서 현황 | getMyBooks, confirmBook |
| BookCheckLive.gs | 학생이 쓴 책을 바로 read365 검색, 확정 정보 저장 | checkBooksText, saveConfirmedBook |
| BookMetaApi.gs | 카카오 도서 검색으로 저자·출판사 자동 채우기 (키는 스크립트 속성 KAKAO_REST_API_KEY) | searchBookMeta |
| ReadingLogApi.gs | 주간 독서록 저장·조회, 관리자 날짜별 기록 현황 | saveReadingLog, getReadingLog, readingLogTodayOverview |
| inquiry.gs | 탐구 질문 다듬기 (탐구질문 탭) | saveInquiry, getInquiry |
| grades.gs | 내 성적 보기 — 비번 재확인 후 본인 성적만 (GRADES_OPEN으로 열고 닫음) | getGrades |
| slides.gs | 특강 자료 보기 — 비번 재확인 후 드라이브 비공개 폴더의 슬라이드 그림 전달 (SLIDES_OPEN으로 열고 닫음) | getSlidesInfo, getSlides |

배포: 배포 → 배포 관리 → 연필 → 버전: 새 버전 → 배포 (새 배포 금지: 주소가 바뀜)
