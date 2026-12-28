import { type User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Info,
  Lock,
  LogIn,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  User,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEBT_TYPE_META,
  NSF_COLLATERAL_LABELS,
  NSF_LIMIT_LABELS,
  evaluateNsfTrack,
  type DebtItem,
  type NsfDetailState,
  type WizardState,
} from '../data/guideData';

const STORAGE_KEY_AI_CHAT = 'debtGuide_aiChat_v1';

interface QuotaInfo {
  used: number;
  limit: number;
  remaining: number;
  resetDate: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

interface AiCounselTabProps {
  user: FirebaseUser | null;
  onRequestSignIn: () => void;
  wizardState: WizardState;
  nsfDetail: NsfDetailState;
  debts: DebtItem[];
  onCopyPhone: (phone: string) => void;
  onCopyText: (text: string, successMsg?: string) => void;
}

const SUGGESTED_QUESTIONS = [
  '새출발기금 매입형과 중개형은 구체적으로 무엇이 다른가요?',
  '담보대출과 신용대출이 섞인 부실차주는 감면이 어떻게 적용되나요?',
  '신복위 개인워크아웃과 법원 개인회생 중 어떤 게 더 유리할까요?',
  '신청 직후에도 추심 전화가 오면 어떻게 대처해야 하나요?',
  '최근 6개월 내 만기연장·대환한 대출도 조정 대상에서 제외되나요?',
];

const BUSINESS_LABELS = {
  individual: '개인·직장인',
  eligible_biz: '2020.4~2025.6 사업 영위 소상공인',
  other_biz: '기타 사업자',
};

const DELINQUENCY_LABELS = {
  d30: '연체 없음~30일 이하',
  d89: '연체 31~89일',
  d90: '연체 90일(3개월) 이상',
};

const DEBT_TYPE_LABELS = {
  affiliated: '협약 금융권 중심',
  non_affiliated: '비협약·개인 사채·세금 다수',
};

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SafeMessageText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      blocks.push(
        <ol
          key={`${keyPrefix}-ol`}
          className="list-decimal pl-5 space-y-1 my-1.5 text-slate-700 leading-relaxed"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineBold(item)}</li>
          ))}
        </ol>,
      );
    } else {
      blocks.push(
        <ul
          key={`${keyPrefix}-ul`}
          className="list-disc pl-5 space-y-1 my-1.5 text-slate-700 leading-relaxed"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInlineBold(item)}</li>
          ))}
        </ul>,
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);

    if (bulletMatch) {
      if (listItems.length > 0 && listOrdered) flushList(`b-${idx}`);
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }
    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) flushList(`o-${idx}`);
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(`f-${idx}`);
    if (!trimmed) {
      blocks.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }

    const headingMatch = /^#{1,3}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${idx}`} className="font-bold text-slate-900 mt-2 mb-1">
          {renderInlineBold(headingMatch[1])}
        </p>,
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-slate-700 leading-relaxed">
        {renderInlineBold(trimmed)}
      </p>,
    );
  });

  flushList('end');
  return <div className="space-y-1 text-xs sm:text-sm break-words">{blocks}</div>;
}

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_CHAT);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') &&
          typeof (m as ChatMessage).text === 'string' &&
          !(m as ChatMessage).isError,
      )
      .slice(-30);
  } catch {
    return [];
  }
}

export function AiCounselTab({
  user,
  onRequestSignIn,
  wizardState,
  nsfDetail,
  debts,
  onCopyPhone,
  onCopyText,
}: AiCounselTabProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const loadQuota = useCallback(async () => {
    if (!user) {
      setQuota(null);
      return;
    }
    setQuotaLoading(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/ai-counsel/quota', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { quota?: QuotaInfo };
        if (data.quota) setQuota(data.quota);
      }
    } catch {
      // Keep UI calm; server still enforces quota on submit
    } finally {
      setQuotaLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadQuota();
  }, [loadQuota]);

  const isOfflineFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';
  const isQuotaExhausted = quota !== null && quota.remaining <= 0;

  const contextSummary = useMemo(() => {
    const wizardParts: string[] = [];
    if (wizardState.business) wizardParts.push(`사업자: ${BUSINESS_LABELS[wizardState.business]}`);
    if (wizardState.delinquency)
      wizardParts.push(`연체: ${DELINQUENCY_LABELS[wizardState.delinquency]}`);
    if (wizardState.debtType) wizardParts.push(`유형: ${DEBT_TYPE_LABELS[wizardState.debtType]}`);

    const nsfEval = evaluateNsfTrack(wizardState, nsfDetail);
    if (nsfEval) {
      wizardParts.push(`새출발기금 판별: ${nsfEval.trackLabel}`);
      if (nsfDetail.collateral)
        wizardParts.push(`담보구성: ${NSF_COLLATERAL_LABELS[nsfDetail.collateral]}`);
      if (nsfDetail.limitStatus)
        wizardParts.push(`한도·업종: ${NSF_LIMIT_LABELS[nsfDetail.limitStatus]}`);
    }

    let debtSummary = '';
    if (debts.length > 0) {
      const totalMan = debts.reduce((sum, d) => sum + (Number(d.principalMan) || 0), 0);
      const maxOverdue = debts.reduce((m, d) => Math.max(m, Number(d.overdueDays) || 0), 0);
      const typeTotals = new Map<string, number>();
      for (const d of debts) {
        const label = DEBT_TYPE_META[d.debtType].label;
        typeTotals.set(label, (typeTotals.get(label) ?? 0) + (Number(d.principalMan) || 0));
      }
      const breakdown = Array.from(typeTotals.entries())
        .map(([k, v]) => `${k} ${v.toLocaleString('ko-KR')}만 원`)
        .join(', ');
      // Intentionally omit creditor names to avoid sending unnecessary identifying details
      debtSummary = `총 ${debts.length}건, 합계 ${totalMan.toLocaleString('ko-KR')}만 원 (최장 연체 ${maxOverdue}일 / 유형별: ${breakdown})`;
    }

    return {
      wizardSummary: wizardParts.join(', '),
      debtSummary,
      hasAny: wizardParts.length > 0 || Boolean(debtSummary),
    };
  }, [wizardState, nsfDetail, debts]);

  useEffect(() => {
    try {
      const clean = messages.filter((m) => !m.isError && m.text.trim()).slice(-30);
      localStorage.setItem(STORAGE_KEY_AI_CHAT, JSON.stringify(clean));
    } catch {
      // Ignore storage errors silently
    }
  }, [messages]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const handleResetChat = () => {
    handleStop();
    setMessages([]);
    try {
      localStorage.removeItem(STORAGE_KEY_AI_CHAT);
    } catch {
      // Ignore
    }
  };

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim();
    if (!question || isStreaming) return;
    if (!user) {
      onRequestSignIn();
      return;
    }
    if (isQuotaExhausted) return;

    const historyForApi = messages
      .filter((m) => !m.isError && m.text.trim())
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: question,
    };
    const assistantId = `a_${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
    };

    setInput('');
    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/ai-counsel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          question,
          history: historyForApi,
          context:
            includeContext && contextSummary.hasAny
              ? {
                  wizardSummary: contextSummary.wizardSummary,
                  debtSummary: contextSummary.debtSummary,
                }
              : undefined,
        }),
      });

      if (!response.ok) {
        let errorText = 'AI 답변을 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.';
        try {
          const errJson = (await response.json()) as { error?: string; quota?: QuotaInfo };
          if (errJson?.error) errorText = errJson.error;
          if (errJson?.quota) setQuota(errJson.quota);
        } catch {
          // Keep default error text
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: errorText, isError: true } : m,
          ),
        );
        return;
      }

      if (!response.body) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, text: '응답 스트림을 열 수 없습니다.', isError: true }
              : m,
          ),
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr) as {
              type?: 'delta' | 'done' | 'error';
              text?: string;
              error?: string;
              quota?: QuotaInfo;
            };
            if (event.quota) {
              setQuota(event.quota);
            }
            if (event.type === 'delta' && event.text) {
              accumulated += event.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: accumulated } : m)),
              );
            } else if (event.type === 'error') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        text: event.error || '답변 생성 중 오류가 발생했습니다.',
                        isError: true,
                      }
                    : m,
                ),
              );
            }
          } catch {
            // Skip malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.text
              ? { ...m, text: '답변 생성이 중단되었습니다.', isError: true }
              : m,
          ),
        );
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text: '네트워크 오류로 AI 상담 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
                isError: true,
              }
            : m,
        ),
      );
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleCopyMessage = (msg: ChatMessage) => {
    onCopyText(msg.text, '답변 내용이 클립보드에 복사되었습니다.');
    setCopiedId(msg.id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === msg.id ? null : cur));
    }, 1800);
  };

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 mb-1">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              실시간 AI 상담 도우미
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              AI 채무조정 상담 Q&amp;A
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              궁금한 채무조정 조건, 매입형·중개형 차이, 개인회생 비교, 추심 대응을 편하게
              질문해 보세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {user && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
                  quotaLoading
                    ? 'bg-slate-50 text-slate-500 border-slate-200'
                    : isQuotaExhausted
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : quota && quota.remaining <= 2
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                }`}
              >
                {quotaLoading
                  ? '잔여 횟수 확인 중...'
                  : quota
                    ? `오늘 남은 질문 ${quota.remaining} / ${quota.limit}회`
                    : '일일 한도 확인 대기'}
              </span>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleResetChat}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                대화 초기화
              </button>
            )}
          </div>
        </div>

        {/* Context Opt-in Strip */}
        <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200/70 flex flex-col gap-1.5">
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              disabled={!contextSummary.hasAny}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 disabled:opacity-50"
            />
            <span>내 상황 체크 결과 · 채무 합계 요약 함께 참고하기</span>
          </label>
          {contextSummary.hasAny ? (
            <p className="text-[11px] sm:text-xs text-slate-500 pl-6 leading-relaxed">
              {includeContext ? (
                <>
                  전달 요약(채권자명·개인정보 제외):{' '}
                  <strong className="text-slate-700">
                    {[contextSummary.wizardSummary, contextSummary.debtSummary]
                      .filter(Boolean)
                      .join(' · ')}
                  </strong>
                </>
              ) : (
                '체크 해제됨: 입력한 질문 내용만으로 답변합니다.'
              )}
            </p>
          ) : (
            <p className="text-[11px] text-slate-400 pl-6">
              ‘내 상황 체크’나 ‘상환금 계산기’ 채무 목록을 입력해 두면 내 상황에 맞춘 답변을 받을
              수 있습니다.
            </p>
          )}
        </div>

        {/* Chat Messages Area */}
        <div className="p-4 sm:p-6 min-h-[340px] max-h-[520px] overflow-y-auto space-y-4 bg-gradient-to-b from-white to-slate-50/60">
          {isOfflineFile ? (
            <div className="my-6 max-w-lg mx-auto rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-200/80 text-slate-600 flex items-center justify-center mx-auto">
                <Info className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  오프라인 HTML 버전으로 열려 있습니다
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                  실시간 AI 상담 Q&amp;A와 Google 계정 동기화는 보안·API 연동 구조상 온라인 웹
                  버전에서만 사용할 수 있습니다.
                </p>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                내 상황 체크(매입형·중개형 진단), 3자 비교, 개인회생 진단, 진행 절차, 상환금
                계산기, 전화 대응 멘트, 체크리스트, 인쇄/PDF 요약은 이 파일 그대로 모두
                이용하실 수 있습니다.
              </p>
            </div>
          ) : !user ? (
            <div className="my-6 max-w-lg mx-auto rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-6 text-center space-y-3.5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Google 로그인 후 이용할 수 있습니다
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                  안정적인 무료 운영과 과도한 호출 방지를 위해 AI 상담 Q&amp;A는{' '}
                  <strong>Google 로그인 사용자 전용</strong>으로 제공됩니다. 계정당{' '}
                  <strong>하루 10회</strong>까지 질문할 수 있으며 매일 자정(한국 시간)에
                  초기화됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Google로 로그인하고 AI 상담 시작하기
              </button>
              <p className="text-[11px] text-slate-500">
                로그인하지 않아도 내 상황 체크·비교·개인회생 진단·계산기·체크리스트는 그대로
                이용하실 수 있습니다.
              </p>
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-slate-100/90 border border-slate-200/70 px-4 py-3 text-xs sm:text-sm text-slate-700 leading-relaxed max-w-2xl">
                  <p className="font-semibold text-slate-900 mb-1">
                    안녕하세요, 채무조정 한눈에 가이드 AI 상담 도우미입니다.
                  </p>
                  <p>
                    신용회복위원회·새출발기금(매입형·중개형)·개인회생 기준을 바탕으로 궁금하신 점을
                    알기 쉽게 정리해 드립니다. 아래 예시 질문을 눌러 바로 시작하시거나, 직접
                    상황을 입력해 보세요.
                  </p>
                </div>
              </div>

              <div className="pl-0 sm:pl-11 space-y-2">
                <div className="text-[11px] font-semibold text-slate-500">자주 묻는 시작 질문</div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => void sendQuestion(q)}
                      className="text-left px-3 py-2 rounded-xl text-xs font-medium bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-200 hover:border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 sm:gap-3 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        msg.isError
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {msg.isError ? (
                        <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Bot className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                  )}

                  <div
                    className={`rounded-2xl px-4 py-3 max-w-[88%] sm:max-w-[82%] ${
                      isUser
                        ? 'rounded-tr-sm bg-slate-900 text-white text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words'
                        : msg.isError
                          ? 'rounded-tl-sm bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm leading-relaxed'
                          : 'rounded-tl-sm bg-white border border-slate-200/90 shadow-xs'
                    }`}
                  >
                    {isUser ? (
                      msg.text
                    ) : msg.text ? (
                      <>
                        {msg.isError ? (
                          <p>{msg.text}</p>
                        ) : (
                          <SafeMessageText text={msg.text} />
                        )}
                        {!msg.isError && !isStreaming && (
                          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                                  복사됨
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" aria-hidden="true" />
                                  답변 복사
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 py-1 text-xs text-slate-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:120ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:240ms]" />
                        <span className="ml-1">답변을 정리하고 있습니다...</span>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-5 border-t border-slate-200/80 bg-white space-y-2.5"
        >
          {user && isQuotaExhausted && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
              오늘 질문 한도({quota?.limit ?? 10}회)를 모두 사용하셨습니다. 내일 자정(한국 시간)에
              초기화되며, 급한 문의는 아래 공식 대표번호로 바로 확인해 보세요.
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(input);
                }
              }}
              placeholder={
                isOfflineFile
                  ? '오프라인 HTML 버전에서는 실시간 AI 상담을 이용할 수 없습니다.'
                  : !user
                    ? 'Google 로그인 후 질문을 입력할 수 있습니다.'
                    : isQuotaExhausted
                      ? '오늘 질문 한도를 모두 사용했습니다. 내일 다시 이용해 주세요.'
                      : '예) 폐업한 개인사업자인데 연체는 20일 됐습니다. 새출발기금 중개형 신청이 가능할까요?'
              }
              rows={2}
              maxLength={1500}
              disabled={isOfflineFile || !user || isStreaming || isQuotaExhausted}
              className="flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400"
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                중단
              </button>
            ) : (
              <button
                type="submit"
                disabled={isOfflineFile || !user || isQuotaExhausted || !input.trim()}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                질문하기
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Enter 전송 · Shift+Enter 줄바꿈 ({input.length} / 1,500자)</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCopyPhone('1600-5500')}
                className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold cursor-pointer"
              >
                신복위 1600-5500
              </button>
              <button
                type="button"
                onClick={() => onCopyPhone('1660-1378')}
                className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 hover:bg-teal-100 font-semibold cursor-pointer"
              >
                새출발 1660-1378
              </button>
              <button
                type="button"
                onClick={() => onCopyPhone('132')}
                className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold cursor-pointer"
              >
                법률구조 132
              </button>
            </div>
          </div>
        </form>

        {/* Notice */}
        <div className="px-5 sm:px-6 pb-5 bg-white">
          <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              주민등록번호·계좌번호·카드번호·실명 등 민감한 개인정보는 입력하지 마세요. AI 답변은
              이해를 돕기 위한 <strong>참고용 일반 정보</strong>이며, 최종 자격 및 조건은 공식
              기관(1600-5500 / 1660-1378 / 132) 상담을 통해 확정하시기 바랍니다.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
