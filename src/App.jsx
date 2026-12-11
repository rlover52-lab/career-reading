import { useState } from 'react';
import Login from './components/Login';
import CareerForm from './components/CareerForm';
import HistoryView from './components/HistoryView';
import ReadingLog from './components/ReadingLog';
import BookStatus from './components/BookStatus';
import AdminDashboard from './components/AdminDashboard';
import InquiryQuestion from './components/InquiryQuestion';
import GradeView from './components/GradeView';
import SlideViewer from './components/SlideViewer';

// view: 'menu' | 'form' | 'history' | 'readingLog' | 'books' | 'inquiry'
export default function App() {
  const [student, setStudent] = useState(null); // { studentId, studentName, isAdmin, password }
  const [view, setView] = useState('menu');
  const [justSubmitted, setJustSubmitted] = useState(false);

  function handleLogout() {
    setStudent(null);
    setView('menu');
    setJustSubmitted(false);
  }

  if (!student) {
    return (
      <div className="app-shell">
        <Login onLoginSuccess={setStudent} />
      </div>
    );
  }

  if (student.isAdmin) {
    return (
      <div className="app-shell">
        <div className="app-header">
          <span className="brand">나의 진로 기록장 · 관리자</span>
          <div>
            <span className="student-name">{student.studentName}님</span>{' '}
            <button className="logout-link" onClick={handleLogout}>
              로그아웃
            </button>
          </div>
        </div>
        <AdminDashboard studentId={student.studentId} password={student.password} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="app-header">
        <span className="brand">나의 진로 기록장</span>
        <div>
          <span className="student-name">{student.studentName}님</span>{' '}
          <button className="logout-link" onClick={handleLogout}>
            로그아웃
          </button>
        </div>
      </div>

      {view === 'menu' && (
        <div className="panel menu-grid">
          {justSubmitted && (
            <div className="record-card">
              <div className="record-date">방금 저장됨</div>
              <p style={{ margin: 0, fontSize: 14 }}>기록이 잘 저장되었어요. 이력에서 확인할 수 있어요.</p>
            </div>
          )}

          <div className="menu-card">
            <h2>내 성적 보기</h2>
            <p>예비 고3 워크북을 채울 때 필요한 내 등급·모의고사 성적을 확인해요. (2학년 2학기는 중간고사까지만 반영)</p>
            <button onClick={() => setView('grades')}>확인하기</button>
          </div>

          <div className="menu-card">
            <h2>예비 고3 특강 자료</h2>
            <p>오늘 특강 슬라이드와 워크북을 다시 볼 수 있어요. 태블릿에서는 전체 화면으로 크게 보세요.</p>
            <button onClick={() => setView('slides')}>자료 보기</button>
          </div>

          <div className="menu-card">
            <h2>탐구 질문 다듬기</h2>
            <p>독서록에 적은 질문을 골라, 조사해볼 만한 탐구 질문으로 바꿔보세요.</p>
            <button onClick={() => setView('inquiry')}>시작하기</button>
          </div>

          <div className="menu-card">
            <h2>새 기록 작성하기</h2>
            <p>1학기 되돌아보기부터 2학기 계획까지, 순서대로 작성해보세요.</p>
            <button onClick={() => setView('form')}>작성 시작</button>
          </div>

          <div className="menu-card">
            <h2>나의 기록 이력 보기</h2>
            <p>지금까지 제출한 내용을 다시 불러와 확인할 수 있어요.</p>
            <button onClick={() => setView('history')}>이력 보기</button>
          </div>

          <div className="menu-card">
            <h2>독서록</h2>
            <p>일주일에 한 번, 읽고 있는 책의 진도와 감상을 간단히 기록해보세요.</p>
            <button onClick={() => setView('readingLog')}>기록하러 가기</button>
          </div>

          <div className="menu-card">
            <h2>나의 도서 현황</h2>
            <p>2학기에 읽고 싶다고 적은 책이 학교 도서관에 있는지 확인해보세요.</p>
            <button onClick={() => setView('books')}>확인하러 가기</button>
          </div>
        </div>
      )}

      {view === 'form' && (
        <CareerForm
          studentId={student.studentId}
          studentName={student.studentName}
          onCancel={() => setView('menu')}
          onDone={() => {
            setJustSubmitted(true);
            setView('menu');
          }}
        />
      )}

      {view === 'history' && <HistoryView studentId={student.studentId} onCancel={() => setView('menu')} />}

      {view === 'readingLog' && (
        <ReadingLog studentId={student.studentId} studentName={student.studentName} onCancel={() => setView('menu')} />
      )}

      {view === 'grades' && (
        <GradeView studentId={student.studentId} password={student.password} onCancel={() => setView('menu')} />
      )}

      {view === 'slides' && (
        <SlideViewer studentId={student.studentId} password={student.password} onCancel={() => setView('menu')} />
      )}

      {view === 'inquiry' && (
        <InquiryQuestion studentId={student.studentId} studentName={student.studentName} onCancel={() => setView('menu')} />
      )}

      {view === 'books' && (
        <BookStatus studentId={student.studentId} studentName={student.studentName} onCancel={() => setView('menu')} />
      )}
    </div>
  );
}