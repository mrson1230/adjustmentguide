import { ChevronDown, Globe, Info, PenLine, RefreshCw, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  REVIEW_CARDS,
  REVIEW_CATEGORY_META,
  type ReviewCategory,
  type SharedReviewItem,
  type UserReviewEntry,
} from '../data/guideData';

const FILTERS: { id: ReviewCategory; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'contact', label: '독촉·연락 대처' },
  { id: 'duration', label: '소요 기간·취소' },
  { id: 'rejection', label: '부동의·카드·갱신' },
  { id: 'prep', label: '신청 전 준비' },
];

const CATEGORY_OPTIONS: Exclude<ReviewCategory, 'all'>[] = [
  'contact',
  'duration',
  'rejection',
  'prep',
];

interface ReviewsTabProps {
  userReviews: UserReviewEntry[];
  sharedReviews: SharedReviewItem[];
  sharedLoading: boolean;
  currentUid: string | null;
  onRefreshShared: () => void;
  onRequestSignIn: () => void;
  onAddUserReview: (
    entry: Omit<UserReviewEntry, 'id' | 'createdAt'>,
    sharePublicly: boolean,
  ) => Promise<void> | void;
  onDeleteUserReview: (id: string) => void;
  onDeleteSharedReview: (id: string) => void;
}

export function ReviewsTab({
  userReviews,
  sharedReviews,
  sharedLoading,
  currentUid,
  onRefreshShared,
  onRequestSignIn,
  onAddUserReview,
  onDeleteUserReview,
  onDeleteSharedReview,
}: ReviewsTabProps) {
  const [category, setCategory] = useState<ReviewCategory>('all');
  const [isFormOpen, setIsFormOpen] = useState(true);

  const [formCategory, setFormCategory] = useState<Exclude<ReviewCategory, 'all'>>('contact');
  const [author, setAuthor] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tip, setTip] = useState('');
  const [sharePublicly, setSharePublicly] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const visibleSharedReviews =
    category === 'all' ? sharedReviews : sharedReviews.filter((r) => r.category === category);
  const visibleUserReviews =
    category === 'all' ? userReviews : userReviews.filter((r) => r.category === category);
  const visibleCards =
    category === 'all' ? REVIEW_CARDS : REVIEW_CARDS.filter((c) => c.category === category);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle || !trimmedContent || submitting) return;

    setSubmitting(true);
    try {
      await onAddUserReview(
        {
          category: formCategory,
          title: trimmedTitle,
          content: trimmedContent,
          tip: tip.trim() || undefined,
          author: author.trim() || undefined,
        },
        sharePublicly && Boolean(currentUid),
      );
      setTitle('');
      setContent('');
      setTip('');
      setAuthor('');
      setSharePublicly(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 mb-2">
              경험자 사례 · 참고용 팁 (개인 상황별로 다를 수 있음)
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              경험자 후기 &amp; 현실 팁
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              공개 사례와 다른 이용자들이 익명으로 공유한 실제 팁을 한곳에서 확인하세요.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 self-start" role="group" aria-label="후기 유형 필터">
            {FILTERS.map((f) => {
              const active = category === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCategory(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Distinction Banner */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/70 p-3.5 text-xs text-indigo-950 leading-relaxed">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              이 탭의 내용은 <strong>공식 안내가 아닌 ‘경험자 사례·참고용 팁’</strong>입니다. 최종
              판단 전에는 반드시 공식 콜센터(1600-5500 / 1660-1378)로 확인하세요.
            </span>
          </div>
          <button
            type="button"
            onClick={onRefreshShared}
            disabled={sharedLoading}
            className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100/60 font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${sharedLoading ? 'animate-spin' : ''}`} />
            공유 후기 새로고침
          </button>
        </div>

        {/* User Review / Tip Input Form */}
        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsFormOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-slate-100/80 transition-colors cursor-pointer"
            aria-expanded={isFormOpen}
          >
            <div className="flex items-center gap-2">
              <PenLine className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
              <span className="text-sm font-bold text-slate-900">
                나의 경험담 · 팁 직접 작성하기
              </span>
              {userReviews.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800">
                  내 메모 {userReviews.length}건
                </span>
              )}
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                isFormOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isFormOpen && (
            <form
              onSubmit={handleSubmit}
              className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-200/80 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label
                    htmlFor="reviewCategory"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    분류
                  </label>
                  <select
                    id="reviewCategory"
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as Exclude<ReviewCategory, 'all'>)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {REVIEW_CATEGORY_META[opt].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-7">
                  <label
                    htmlFor="reviewAuthor"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    닉네임 <span className="text-slate-400 font-normal">(선택, 비워두면 익명)</span>
                  </label>
                  <input
                    id="reviewAuthor"
                    type="text"
                    maxLength={30}
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="예: 익명 자영업자, 2025년 신청자"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reviewTitle"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  제목 <span className="text-red-500">*</span>
                </label>
                <input
                  id="reviewTitle"
                  type="text"
                  required
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 상담 예약 전 부채내역서 미리 뽑아가니 훨씬 빨랐어요"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="reviewContent"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  경험담 / 유용한 내용 <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="reviewContent"
                  required
                  rows={3}
                  maxLength={800}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="직접 겪은 진행 과정이나 도움이 되었던 대처 방법을 간단히 적어 주세요."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="reviewTip"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  한 줄 현실 팁 <span className="text-slate-400 font-normal">(선택)</span>
                </label>
                <input
                  id="reviewTip"
                  type="text"
                  maxLength={200}
                  value={tip}
                  onChange={(e) => setTip(e.target.value)}
                  placeholder="예: 접수 직후 받은 문자는 캡처해서 메모장에 따로 모아두세요."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              {/* Public Share Toggle */}
              <div className="rounded-xl border border-indigo-200/80 bg-white p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                {currentUid ? (
                  <label className="flex items-start sm:items-center gap-2 cursor-pointer select-none text-xs sm:text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={sharePublicly}
                      onChange={(e) => setSharePublicly(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 mt-0.5 sm:mt-0"
                    />
                    <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-900">
                      <Globe className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                      다른 이용자와도 익명으로 공유하기 (Firebase 저장)
                    </span>
                  </label>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                    <span className="text-xs text-slate-600 inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      로그인하면 다른 이용자들과 익명으로 팁을 공유할 수 있습니다.
                    </span>
                    <button
                      type="button"
                      onClick={onRequestSignIn}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                    >
                      Google 로그인
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  성명·주민번호·계좌번호·연락처 등 민감한 개인정보는 절대 입력하지 마세요.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="shrink-0 self-start sm:self-auto px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submitting
                    ? '저장 중...'
                    : sharePublicly && currentUid
                      ? '익명 공유 게시하기'
                      : '내 브라우저에 저장'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Review Cards Grid (Shared Community + Local Drafts + Curated Cases) */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleSharedReviews.map((entry) => {
            const meta = REVIEW_CATEGORY_META[entry.category];
            const isMine = currentUid && entry.ownerId === currentUid;
            return (
              <article
                key={`shared-${entry.id}`}
                className="rounded-2xl border-2 border-teal-200/90 bg-teal-50/20 p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass}`}
                    >
                      {meta.badgeText}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800">
                      <Globe className="w-3 h-3" aria-hidden="true" />
                      이용자 공유
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{entry.dateLabel}</span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">{entry.title}</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {entry.content}
                </p>
                {entry.tip && (
                  <div className="rounded-lg bg-white border border-teal-100 p-3 text-xs text-slate-600 leading-relaxed">
                    <strong>현실 팁:</strong> {entry.tip}
                  </div>
                )}
                <div className="mt-auto pt-2 border-t border-teal-100/80 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500">작성자: {entry.authorLabel}</span>
                  {isMine && (
                    <button
                      type="button"
                      onClick={() => onDeleteSharedReview(entry.id)}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 transition-colors cursor-pointer"
                      aria-label="공유한 글 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      삭제
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {visibleUserReviews.map((entry) => {
            const meta = REVIEW_CATEGORY_META[entry.category];
            return (
              <article
                key={entry.id}
                className="rounded-2xl border-2 border-indigo-200/80 bg-indigo-50/20 p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass}`}
                    >
                      {meta.badgeText}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800">
                      내 작성 메모
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{entry.createdAt}</span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">{entry.title}</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {entry.content}
                </p>
                {entry.tip && (
                  <div className="rounded-lg bg-white border border-indigo-100 p-3 text-xs text-slate-600 leading-relaxed">
                    <strong>현실 팁:</strong> {entry.tip}
                  </div>
                )}
                <div className="mt-auto pt-2 border-t border-indigo-100/80 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500">
                    작성자: {entry.author || '익명'} · 브라우저 저장
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteUserReview(entry.id)}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 transition-colors cursor-pointer"
                    aria-label="작성한 글 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    삭제
                  </button>
                </div>
              </article>
            );
          })}

          {visibleCards.map((card) => (
            <article
              key={card.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${card.badgeClass}`}
                >
                  {card.badgeText}
                </span>
                <span className="text-[11px] text-slate-400">{card.sourceMeta}</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">{card.title}</h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {card.bodyParts.map((part, idx) =>
                  part.bold ? (
                    <strong key={idx}>{part.bold}</strong>
                  ) : (
                    <span key={idx}>{part.text}</span>
                  ),
                )}
              </p>
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 leading-relaxed">
                <strong>현실 팁:</strong> {card.tip}
              </div>
              <div className="mt-auto pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">{card.sourceLabel}</span>
                <div className="flex gap-2.5">
                  {card.links.map((link) => (
                    <a
                      key={link.href + link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-blue-700 hover:underline"
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
