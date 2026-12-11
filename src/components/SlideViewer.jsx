import { useCallback, useEffect, useRef, useState } from 'react';
import { getSlides, getSlidesInfo } from '../api';

// 특강 자료 보기: 드라이브 비공개 폴더의 슬라이드 그림을 로그인 확인 후 불러와 넘겨 보기
const DECKS = [
  { key: 'lecture', label: '특강 슬라이드' },
  { key: 'workbook', label: '워크북' },
];
const CHUNK = 4; // 한 번에 불러오는 장 수 (Apps Script slides.gs의 SLIDES_MAX_PER_CALL과 같게)
const CREDIT = '자료 출처: 숭신고등학교 진로전담교사 김강석 (CC BY-NC, 비영리 목적으로만 이용하고 출처를 밝혀 주세요)';

const chunkStart = (page) => Math.floor((page - 1) / CHUNK) * CHUNK + 1;

export default function SlideViewer({ studentId, password, onCancel }) {
  const [counts, setCounts] = useState(null);
  const [deck, setDeck] = useState('lecture');
  const [page, setPage] = useState(1);
  const [, setVersion] = useState(0); // 그림이 도착하면 화면 갱신
  const [error, setError] = useState('');
  const cache = useRef(new Map()); // 'lecture-3' → data URL
  const pending = useRef(new Map()); // 'lecture-1' → Promise (같은 묶음 중복 요청 방지)
  const touchX = useRef(null);
  const frameRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    getSlidesInfo(studentId, password)
      .then((res) => {
        if (cancelled) return;
        if (res.success) setCounts(res.counts);
        else setError(res.message || '자료를 불러오지 못했습니다.');
      })
      .catch(() => !cancelled && setError('서버에 연결할 수 없습니다.'));
    return () => {
      cancelled = true;
    };
  }, [studentId, password]);

  const total = counts ? counts[deck] || 0 : 0;

  const loadChunk = useCallback(
    (d, from, retry = 1) => {
      const key = `${d}-${from}`;
      if (cache.current.has(`${d}-${from}`) || pending.current.has(key)) return pending.current.get(key);
      const p = getSlides(studentId, password, d, from, CHUNK)
        .then((res) => {
          if (!res.success) throw new Error(res.message || '자료를 불러오지 못했습니다.');
          res.images.forEach((img) => cache.current.set(`${d}-${img.page}`, img.data));
          setVersion((v) => v + 1);
        })
        .catch((e) => {
          pending.current.delete(key);
          if (retry > 0) return new Promise((r) => setTimeout(r, 1200)).then(() => loadChunk(d, from, retry - 1));
          throw e;
        })
        .finally(() => {
          if (cache.current.has(`${d}-${from}`)) pending.current.delete(key);
        });
      pending.current.set(key, p);
      return p;
    },
    [studentId, password]
  );

  // 지금 장이 든 묶음 + 다음 묶음 미리 불러오기
  useEffect(() => {
    if (!total) return;
    const cur = chunkStart(page);
    const first = loadChunk(deck, cur);
    if (first && first.catch) first.catch((e) => setError(e.message || '자료를 불러오지 못했습니다.'));
    const next = cur + CHUNK;
    if (next <= total) {
      Promise.resolve(first)
        .then(() => loadChunk(deck, next))
        .catch(() => {});
    }
  }, [deck, page, total, loadChunk]);

  const go = useCallback(
    (p) => {
      if (!total) return;
      setError('');
      setPage(Math.min(total, Math.max(1, p)));
    },
    [total]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1);
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, go]);

  function switchDeck(d) {
    if (d === deck) return;
    setDeck(d);
    setPage(1);
    setError('');
  }

  function onTouchStart(e) {
    touchX.current = e.touches[0].clientX;
  }
  function onTouchEnd(e) {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? page + 1 : page - 1);
  }

  function toggleFullscreen() {
    const el = frameRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  }

  function retry() {
    setError('');
    pending.current.delete(`${deck}-${chunkStart(page)}`);
    loadChunk(deck, chunkStart(page))?.catch?.((e) => setError(e.message || '자료를 불러오지 못했습니다.'));
  }

  const src = cache.current.get(`${deck}-${page}`);

  return (
    <div className="panel slides-panel">
      <button className="back-link" onClick={onCancel}>
        ← 메뉴로
      </button>
      <h2 className="slides-title">예비 고3 특강 자료</h2>

      <div className="slides-tabs">
        {DECKS.map((d) => (
          <button key={d.key} className={deck === d.key ? 'active' : ''} onClick={() => switchDeck(d.key)}>
            {d.label}
            {counts && <span className="slides-count"> {counts[d.key] || 0}쪽</span>}
          </button>
        ))}
      </div>

      {!counts && !error && <div className="empty-state">자료를 불러오는 중이에요...</div>}

      {counts && (
        <>
          <div
            ref={frameRef}
            className={`slides-frame ${deck === 'workbook' ? 'portrait' : ''}`}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {src ? (
              <img src={src} alt={`${deck === 'lecture' ? '특강 슬라이드' : '워크북'} ${page}쪽`} draggable={false} />
            ) : (
              <div className="slides-loading">{error ? '' : `${page}쪽을 불러오는 중...`}</div>
            )}
            <button className="slides-nav prev" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="이전 쪽">
              ‹
            </button>
            <button className="slides-nav next" onClick={() => go(page + 1)} disabled={page >= total} aria-label="다음 쪽">
              ›
            </button>
          </div>

          <div className="slides-bar">
            <button onClick={() => go(page - 1)} disabled={page <= 1}>
              이전
            </button>
            <label>
              <select value={page} onChange={(e) => go(Number(e.target.value))}>
                {Array.from({ length: total }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>{' '}
              / {total}쪽
            </label>
            <button onClick={() => go(page + 1)} disabled={page >= total}>
              다음
            </button>
            <button className="slides-full" onClick={toggleFullscreen}>
              전체 화면
            </button>
          </div>
        </>
      )}

      {error && (
        <p className="error-text">
          {error}{' '}
          {counts && (
            <button className="logout-link" onClick={retry}>
              다시 시도
            </button>
          )}
        </p>
      )}

      <p className="slides-credit">{CREDIT}</p>
    </div>
  );
}
