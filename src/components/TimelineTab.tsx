import { Check, CheckCircle2, ChevronDown, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TIMELINE_DATA, type TimelineOrg } from '../data/guideData';

interface TimelineTabProps {
  org: TimelineOrg;
  onChangeOrg: (org: TimelineOrg) => void;
  completedMap: Record<TimelineOrg, Record<string, boolean>>;
  onToggleStepComplete: (org: TimelineOrg, stepNum: string) => void;
  onResetOrgProgress: (org: TimelineOrg) => void;
}

export function TimelineTab({
  org,
  onChangeOrg,
  completedMap,
  onToggleStepComplete,
  onResetOrgProgress,
}: TimelineTabProps) {
  const data = TIMELINE_DATA[org];
  const orgCompleted = completedMap[org] ?? {};

  const getFirstIncomplete = () =>
    data.steps.find((s) => !orgCompleted[s.num])?.num ?? data.steps[data.steps.length - 1].num;

  const [openSteps, setOpenSteps] = useState<Record<string, boolean>>(() => ({
    [getFirstIncomplete()]: true,
  }));

  useEffect(() => {
    const target =
      data.steps.find((s) => !orgCompleted[s.num])?.num ?? data.steps[0].num;
    setOpenSteps({ [target]: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org]);

  const isTeal = data.accent === 'teal';
  const totalSteps = data.steps.length;
  const completedCount = data.steps.filter((s) => Boolean(orgCompleted[s.num])).length;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const allDone = completedCount === totalSteps && totalSteps > 0;
  const currentStepNum = data.steps.find((s) => !orgCompleted[s.num])?.num ?? null;

  const accent = isTeal
    ? {
        dotDone: 'bg-teal-600 text-white border-teal-600',
        dotCurrent: 'bg-teal-700 text-white border-teal-700 shadow-md shadow-teal-200',
        dotRing: 'bg-teal-400/50',
        lineDone: 'bg-teal-500',
        lineBg: 'bg-teal-100',
        cardCurrent: 'border-teal-500 ring-2 ring-teal-100 bg-teal-50/25 shadow-sm',
        cardDone: 'border-teal-200 bg-slate-50/60',
        cardIdle: 'border-slate-200 bg-white',
        badgeCurrent: 'bg-teal-700 text-white border-teal-700',
        badgeDone: 'bg-teal-100 text-teal-800 border-teal-200',
        badgeIdle: 'bg-teal-50 text-teal-800 border-teal-200',
        barGradient: 'from-teal-500 to-emerald-500',
        progressText: 'text-teal-700',
        toggleDone: 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800',
        toggleIdle: 'bg-white text-teal-700 border-teal-300 hover:bg-teal-50',
        pillCurrent: 'bg-teal-100 text-teal-800',
        banner: 'bg-teal-50 border-teal-200 text-teal-900',
      }
    : {
        dotDone: 'bg-blue-600 text-white border-blue-600',
        dotCurrent: 'bg-blue-700 text-white border-blue-700 shadow-md shadow-blue-200',
        dotRing: 'bg-blue-400/50',
        lineDone: 'bg-blue-500',
        lineBg: 'bg-blue-100',
        cardCurrent: 'border-blue-500 ring-2 ring-blue-100 bg-blue-50/25 shadow-sm',
        cardDone: 'border-blue-200 bg-slate-50/60',
        cardIdle: 'border-slate-200 bg-white',
        badgeCurrent: 'bg-blue-700 text-white border-blue-700',
        badgeDone: 'bg-blue-100 text-blue-800 border-blue-200',
        badgeIdle: 'bg-blue-50 text-blue-800 border-blue-200',
        barGradient: 'from-blue-600 to-teal-500',
        progressText: 'text-blue-700',
        toggleDone: 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800',
        toggleIdle: 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50',
        pillCurrent: 'bg-blue-100 text-blue-800',
        banner: 'bg-blue-50 border-blue-200 text-blue-900',
      };

  const toggleExpand = (num: string) => {
    setOpenSteps((prev) => ({ ...prev, [num]: !prev[num] }));
  };

  const focusStep = (num: string) => {
    setOpenSteps((prev) => ({ ...prev, [num]: true }));
    const el = document.getElementById(`timeline-step-${org}-${num}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleToggleComplete = (num: string) => {
    const willBeDone = !orgCompleted[num];
    onToggleStepComplete(org, num);
    if (willBeDone) {
      // Automatically open the next incomplete step for a smooth flow
      const nextStep = data.steps.find(
        (s) => s.num !== num && !orgCompleted[s.num],
      );
      if (nextStep) {
        setOpenSteps((prev) => ({ ...prev, [num]: false, [nextStep.num]: true }));
      }
    }
  };

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        {/* Header & Org Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">단계별 진행 절차 타임라인</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              단계 번호나 완료 버튼을 눌러 내 진행 상태를 체크해 보세요. (자동 저장)
            </p>
          </div>
          <div
            className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto"
            role="group"
            aria-label="절차 기관 선택"
          >
            <button
              type="button"
              onClick={() => onChangeOrg('ccrs')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                org === 'ccrs'
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              신용회복위원회
            </button>
            <button
              type="button"
              onClick={() => onChangeOrg('nsf')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                org === 'nsf'
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              새출발기금
            </button>
          </div>
        </div>

        {/* Interactive Progress Bar & Mini Stepper */}
        <div className="mt-5 rounded-2xl bg-slate-50 border border-slate-200/80 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
              <span className="text-slate-700">
                {org === 'ccrs' ? '신용회복위원회' : '새출발기금'} 진행률
              </span>
              <span className={`font-bold tabular-nums ${accent.progressText}`}>
                {completedCount} / {totalSteps} 완료 ({progressPct}%)
              </span>
            </div>
            <button
              type="button"
              onClick={() => onResetOrgProgress(org)}
              disabled={completedCount === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              진행 초기화
            </button>
          </div>

          <div className="w-full h-2.5 bg-slate-200/90 rounded-full overflow-hidden">
            <div
              className={`h-full bg-gradient-to-r ${accent.barGradient} rounded-full transition-all duration-500 ease-out`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Horizontal Mini Stepper */}
          <div className="pt-1 flex items-center justify-between">
            {data.steps.map((step, idx) => {
              const isDone = Boolean(orgCompleted[step.num]);
              const isCurrent = !isDone && currentStepNum === step.num;
              const isLast = idx === data.steps.length - 1;
              const nextIsReached =
                !isLast &&
                (Boolean(orgCompleted[data.steps[idx + 1].num]) ||
                  currentStepNum === data.steps[idx + 1].num);

              return (
                <div
                  key={`mini-${org}-${step.num}`}
                  className={`flex items-center ${isLast ? '' : 'flex-1'}`}
                >
                  <button
                    type="button"
                    onClick={() => focusStep(step.num)}
                    className="flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none shrink-0"
                    title={`${step.num}단계: ${step.title}`}
                  >
                    <span className="relative flex items-center justify-center">
                      {isCurrent && (
                        <span
                          className={`step-active-ring absolute inset-0 rounded-full ${accent.dotRing}`}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                          isDone
                            ? accent.dotDone
                            : isCurrent
                              ? accent.dotCurrent
                              : 'bg-white text-slate-400 border-slate-300 group-hover:border-slate-400'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                        ) : (
                          step.num
                        )}
                      </span>
                    </span>
                    <span
                      className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${
                        isCurrent
                          ? 'text-slate-900 font-bold'
                          : isDone
                            ? accent.progressText
                            : 'text-slate-400'
                      }`}
                    >
                      STEP {step.num}
                    </span>
                  </button>
                  {!isLast && (
                    <div
                      className={`flex-1 h-1 mx-1.5 sm:mx-2.5 rounded-full overflow-hidden -mt-5 ${accent.lineBg}`}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-500 ease-out ${accent.lineDone}`}
                        style={{
                          width: isDone ? '100%' : nextIsReached ? '40%' : '0%',
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* All Done Banner */}
        {allDone && (
          <div
            className={`mt-4 flex items-center gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm font-medium tab-fade-in ${accent.banner}`}
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              모든 단계를 완료로 표시했습니다! 확정 약정서와 첫 납부 일정을 잘 챙겨 두세요.
            </span>
          </div>
        )}

        {/* Vertical Interactive Timeline */}
        <div className="mt-6">
          {data.steps.map((step, idx) => {
            const isLast = idx === data.steps.length - 1;
            const isDone = Boolean(orgCompleted[step.num]);
            const isCurrent = !isDone && currentStepNum === step.num;
            const isOpen = Boolean(openSteps[step.num]);

            const cardClass = isCurrent
              ? accent.cardCurrent
              : isDone
                ? accent.cardDone
                : accent.cardIdle;

            const badgeClass = isCurrent
              ? accent.badgeCurrent
              : isDone
                ? accent.badgeDone
                : accent.badgeIdle;

            return (
              <div
                id={`timeline-step-${org}-${step.num}`}
                key={`${org}-${step.num}`}
                className={`relative flex gap-3.5 sm:gap-4 ${isLast ? '' : 'pb-4'}`}
              >
                {/* Stepper Node + Animated Connector Line */}
                <div className="flex flex-col items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(step.num)}
                    aria-label={`${step.num}단계 ${isDone ? '완료 해제' : '완료 표시'}`}
                    title={isDone ? '클릭하여 완료 해제' : '클릭하여 완료 표시'}
                    className="relative flex items-center justify-center cursor-pointer focus:outline-none z-10"
                  >
                    {isCurrent && (
                      <span
                        className={`step-active-ring absolute inset-0 rounded-full ${accent.dotRing}`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                        isDone
                          ? accent.dotDone
                          : isCurrent
                            ? accent.dotCurrent
                            : 'bg-white text-slate-500 border-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                      ) : (
                        step.num
                      )}
                    </span>
                  </button>

                  {!isLast && (
                    <div
                      className={`w-0.5 flex-1 mt-1 rounded-full overflow-hidden ${accent.lineBg}`}
                    >
                      <div
                        className={`w-full transition-all duration-500 ease-out ${accent.lineDone}`}
                        style={{ height: isDone ? '100%' : '0%' }}
                      />
                    </div>
                  )}
                </div>

                {/* Step Accordion Card */}
                <div
                  className={`accordion-item flex-1 rounded-xl border transition-all duration-300 overflow-hidden ${cardClass}`}
                  data-open={isOpen ? 'true' : 'false'}
                >
                  <div className="flex items-start sm:items-center justify-between gap-2 px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleExpand(step.num)}
                      className="flex-1 flex flex-wrap items-center gap-2 text-left cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-md border transition-colors ${badgeClass}`}
                      >
                        STEP {step.num}
                      </span>
                      <span
                        className={`text-sm sm:text-base font-bold transition-colors ${
                          isDone ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-900'
                        }`}
                      >
                        {step.title}
                      </span>
                      {isCurrent && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${accent.pillCurrent}`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                          진행 중
                        </span>
                      )}
                      {isDone && (
                        <span className="inline-flex items-center text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          완료
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(step.num)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                          isDone ? accent.toggleDone : accent.toggleIdle
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">
                          {isDone ? '완료됨' : '완료 표시'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleExpand(step.num)}
                        aria-label={isOpen ? '상세 내용 접기' : '상세 내용 펼치기'}
                        className="p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <ChevronDown className="accordion-chevron w-5 h-5 text-slate-400" />
                      </button>
                    </div>
                  </div>

                  <div className="accordion-content">
                    <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2">
                      <p>{step.summary}</p>
                      <ul className="list-disc pl-5 space-y-1 text-slate-600">
                        {step.points.map((pt, pIdx) => (
                          <li key={pIdx}>
                            {pt.text ?? (
                              <>
                                {pt.prefix}
                                {pt.bold && <strong>{pt.bold}</strong>}
                                {pt.middle}
                                {pt.bold2 && <strong>{pt.bold2}</strong>}
                                {pt.suffix}
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
