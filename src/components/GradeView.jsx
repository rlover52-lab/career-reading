import { useEffect, useState } from 'react';
import { getGrades } from '../api';

// 워크북 ② 경기도 등급 평균별 누적비 (1-1~2-1, 3개 학기 기준)
const PCT_TABLE = [
  [1.0, 0.6], [1.1, 1.2], [1.2, 2.3], [1.3, 3.6], [1.5, 6.7], [1.67, 9.5], [1.83, 13.0], [2.0, 18.1],
  [2.17, 22.5], [2.33, 27.4], [2.5, 32.7], [2.67, 37.9], [2.83, 44.1], [3.0, 51.5], [3.33, 63.5],
  [3.5, 69.0], [3.83, 79.0], [4.0, 84.5], [4.5, 93.9], [5.0, 100],
];

function toTopPct(avg) {
  if (avg == null || isNaN(avg)) return null;
  if (avg <= PCT_TABLE[0][0]) return PCT_TABLE[0][1];
  for (let i = 1; i < PCT_TABLE.length; i++) {
    const [g1, p1] = PCT_TABLE[i - 1];
    const [g2, p2] = PCT_TABLE[i];
    if (avg <= g2) return p1 + ((avg - g1) / (g2 - g1)) * (p2 - p1);
  }
  return 100;
}

const r2 = (x) => (x == null ? '-' : Math.round(x * 100) / 100);
const r1 = (x) => (x == null ? '-' : Math.round(x * 10) / 10);

// s 배열: [학년, 학기, 과목, 구분, 학점, 원점수, 과목평균, 석차등급, 성취도, 수강자수, 선택여부]
function toSubjects(s) {
  return s.map(([year, sem, subject, kind, credit, raw, avg, grade, ach, n]) => ({
    year, sem, subject, kind, credit, raw, avg, grade, ach, n,
  }));
}

function mockSummary(e) {
  const kor = e.kor?.pct;
  const math = e.math?.pct;
  const tams = [e.tam1?.pct, e.tam2?.pct].filter((v) => v != null);
  const tam = tams.length ? tams.reduce((a, b) => a + b, 0) / tams.length : null;
  const ok = kor != null && math != null && tam != null;
  const avg = ok ? (kor + math + tam) / 3 : null;
  return { kor, math, tam, avg, top: avg == null ? null : 100 - avg };
}

export default function GradeView({ studentId, password, onCancel }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getGrades(studentId, password)
      .then((res) => {
        if (cancelled) return;
        if (res.success) setData(res.grades);
        else setError(res.message || '성적을 불러오지 못했습니다.');
      })
      .catch(() => !cancelled && setError('서버에 연결할 수 없습니다.'));
    return () => {
      cancelled = true;
    };
  }, [studentId, password]);

  if (error || !data) {
    return (
      <div className="panel">
        <button className="back-link" onClick={onCancel}>
          ← 메뉴로 돌아가기
        </button>
        {error ? <p className="error-text">{error}</p> : <div className="empty-state">성적 불러오는 중...</div>}
      </div>
    );
  }

  const subjects = toSubjects(data.s || []);
  const graded = subjects.filter((x) => x.grade != null);

  // ① 등급별 과목 수 / 학점 수
  const byGrade = [1, 2, 3, 4, 5].map((g) => {
    const list = graded.filter((x) => x.grade === g);
    const cnt = list.length;
    const cr = list.reduce((a, x) => a + (x.credit || 0), 0);
    return { g, cnt, cr, gxCnt: g * cnt, gxCr: g * cr };
  });
  const tot = byGrade.reduce(
    (a, b) => ({ cnt: a.cnt + b.cnt, cr: a.cr + b.cr, gxCnt: a.gxCnt + b.gxCnt, gxCr: a.gxCr + b.gxCr }),
    { cnt: 0, cr: 0, gxCnt: 0, gxCr: 0 },
  );
  const avgByCredit = tot.cr ? tot.gxCr / tot.cr : null;
  const avgByCount = tot.cnt ? tot.gxCnt / tot.cnt : null;
  const naesinTop = toTopPct(avgByCredit);

  // ③ 모의고사
  const mocks = (data.m || []).map((e) => ({ ...e, sum: mockSummary(e) }));
  const latest = [...mocks].reverse().find((e) => e.sum.top != null);
  let type = null;
  if (latest && naesinTop != null) {
    const diff = latest.sum.top - naesinTop;
    type = diff >= 10 ? 'A' : diff <= -10 ? 'B' : 'C';
  }
  const TYPE_LABEL = { A: 'A 내신 우위형', B: 'B 모의고사 우위형', C: 'C 균형형' };

  const terms = [
    [1, 1], [1, 2], [2, 1], [2, 2],
  ];

  return (
    <div className="panel">
      <button className="back-link" onClick={onCancel}>
        ← 메뉴로 돌아가기
      </button>

      <div className="step-header">
        <h2>내 성적 보기</h2>
        <p>예비 고3 워크북 PART 1을 채울 때 참고하세요. 다른 사람에게 보여주지 마세요.</p>
      </div>

      <div className="record-card" style={{ borderLeft: '4px solid var(--gold)' }}>
        <p style={{ margin: 0, fontSize: 14 }}>
          <strong>주의:</strong> 2학년 2학기 성적은 <strong>중간고사까지만 반영</strong>된 값이에요. 기말고사와
          수행평가가 반영되면 등급과 평균이 달라질 수 있어요.
        </p>
      </div>

      {/* ① 평균 등급 */}
      <div className="step-header" style={{ marginTop: 28 }}>
        <div className="step-number">워크북 ①</div>
        <h2>내 평균 등급 구하기</h2>
        <p>석차등급이 나오는 과목만 셌어요(예체능·과탐실험 등 성취도만 있는 과목은 제외).</p>
      </div>
      <table className="admin-table grade-table">
        <thead>
          <tr>
            <th>등급</th>
            <th>과목 수</th>
            <th>등급 × 과목 수</th>
            <th>학점 수</th>
            <th>등급 × 학점 수</th>
          </tr>
        </thead>
        <tbody>
          {byGrade.map((b) => (
            <tr key={b.g}>
              <td>{b.g}등급</td>
              <td>{b.cnt}</td>
              <td>{b.gxCnt}</td>
              <td>{b.cr}</td>
              <td>{b.gxCr}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 700 }}>
            <td>합계</td>
            <td>{tot.cnt}</td>
            <td>{tot.gxCnt}</td>
            <td>{tot.cr}</td>
            <td>{tot.gxCr}</td>
          </tr>
        </tbody>
      </table>
      <div className="record-card" style={{ marginTop: 12 }}>
        <dl>
          <div>
            <dt>평균 등급 (학점 반영) — 워크북에 쓸 값</dt>
            <dd>
              {tot.gxCr} ÷ {tot.cr} = <strong>{r2(avgByCredit)}</strong>
            </dd>
          </div>
          <div>
            <dt>평균 등급 (과목 수 기준)</dt>
            <dd>
              {tot.gxCnt} ÷ {tot.cnt} = {r2(avgByCount)}
            </dd>
          </div>
          {data.combo?.all && (
            <div>
              <dt>참고: 학교 성적표의 국·영·수·사·과·한국사 평균</dt>
              <dd>
                {data.combo.all} (1학년 {data.combo.g1} / 2학년 {data.combo.g2})
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* ② 상위 % */}
      <div className="step-header" style={{ marginTop: 28 }}>
        <div className="step-number">워크북 ②</div>
        <h2>평균 등급 → 내신 상위 %</h2>
      </div>
      <div className="record-card">
        <p style={{ margin: 0, fontSize: 15 }}>
          내 평균 등급 <strong>{r2(avgByCredit)}</strong> → 내신 상위 약 <strong>{r1(naesinTop)}%</strong>
        </p>
        <p style={{ margin: '6px 0 0', fontSize: 12 }}>워크북 표의 가까운 두 칸 사이를 어림한 값이에요.</p>
      </div>

      {/* ③ 모의고사 */}
      <div className="step-header" style={{ marginTop: 28 }}>
        <div className="step-number">워크북 ③</div>
        <h2>모의고사 · 유형 판정</h2>
        <p>탐구는 두 과목 백분위의 평균으로 계산했어요.</p>
      </div>
      {mocks.length === 0 ? (
        <div className="empty-state">조회된 모의고사 성적이 없어요.</div>
      ) : (
        <table className="admin-table grade-table">
          <thead>
            <tr>
              <th>시험</th>
              <th>국어</th>
              <th>수학</th>
              <th>탐구</th>
              <th>영어 등급</th>
              <th>백분위 평균</th>
              <th>모의 상위 %</th>
            </tr>
          </thead>
          <tbody>
            {mocks.map((e, i) => (
              <tr key={i}>
                <td>{e.y}학년 {e.name}</td>
                <td>{e.sum.kor ?? '-'}</td>
                <td>{e.sum.math ?? '-'}</td>
                <td>{r1(e.sum.tam)}</td>
                <td>{e.eng?.grade ?? '-'}</td>
                <td>{r1(e.sum.avg)}</td>
                <td>{e.sum.top == null ? '-' : `${r1(e.sum.top)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="record-card" style={{ marginTop: 12 }}>
        {type ? (
          <>
            <p style={{ margin: 0, fontSize: 15 }}>
              내신 상위 {r1(naesinTop)}% vs 모의고사({latest.name}) 상위 {r1(latest.sum.top)}% →{' '}
              <strong>{TYPE_LABEL[type]}</strong>
            </p>
            <p style={{ margin: '6px 0 0', fontSize: 12 }}>
              성적은 중간이지만 학생부 이야기가 뚜렷하다면 D 학생부 강점형일 수도 있어요. 최종 판단은 스스로 해보세요.
            </p>
          </>
        ) : (
          <p style={{ margin: 0, fontSize: 14 }}>모의고사 성적이 부족해서 유형을 계산하지 못했어요.</p>
        )}
      </div>

      {/* 과목별 상세 */}
      <div className="step-header" style={{ marginTop: 28 }}>
        <h2>과목별 성적</h2>
      </div>
      {terms.map(([y, sem]) => {
        const list = subjects.filter((x) => x.year === y && x.sem === sem);
        if (!list.length) return null;
        return (
          <div key={`${y}-${sem}`} style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 15, margin: '0 0 6px' }}>
              {y}학년 {sem}학기{y === 2 && sem === 2 ? ' (중간고사까지만 반영)' : ''}
            </h3>
            <table className="admin-table grade-table">
              <thead>
                <tr>
                  <th>과목</th>
                  <th>학점</th>
                  <th>원점수</th>
                  <th>과목평균</th>
                  <th>성취도</th>
                  <th>등급</th>
                  <th>수강자</th>
                </tr>
              </thead>
              <tbody>
                {list.map((x, i) => (
                  <tr key={i}>
                    <td>{x.subject}</td>
                    <td>{x.credit ?? '-'}</td>
                    <td>{x.raw ?? '-'}</td>
                    <td>{x.avg ?? '-'}</td>
                    <td>{x.ach || '-'}</td>
                    <td>{x.grade ?? '-'}</td>
                    <td>{x.n ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
