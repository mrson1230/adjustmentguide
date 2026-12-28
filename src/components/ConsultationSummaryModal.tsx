import { Copy, Printer, X } from 'lucide-react';
import {
  CONTACT_CHECKLIST_ITEMS,
  DEBT_TYPE_META,
  DOC_CHECKLIST_ITEMS,
  NSF_ASSET_LABELS,
  NSF_COLLATERAL_LABELS,
  NSF_LIMIT_LABELS,
  NSF_RISK_REASON_LABELS,
  TIMELINE_DATA,
  evaluateNsfTrack,
  type CalculatorSnapshot,
  type ContactLog,
  type DebtItem,
  type NsfDetailState,
  type TimelineOrg,
  type WizardState,
} from '../data/guideData';

interface ConsultationSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  wizardState: WizardState;
  nsfDetail: NsfDetailState;
  debts: DebtItem[];
  calculatorSnapshot: CalculatorSnapshot | null;
  timelineProgress: Record<TimelineOrg, Record<string, boolean>>;
  checkedMap: Record<string, boolean>;
  contactLogs: ContactLog[];
  onCopyText: (text: string, successMsg?: string) => void;
}

const BUSINESS_LABELS = {
  individual: '개인 · 직장인',
  eligible_biz: '2020.4 ~ 2025.6 사업 영위',
  other_biz: '기타 사업자',
};

const DELINQUENCY_LABELS = {
  d30: '연체 없음 ~ 30일 이하',
  d89: '31일 ~ 89일',
  d90: '90일(3개월) 이상',
};

const DEBT_TYPE_LABELS = {
  affiliated: '협약 금융권 채무 중심',
  non_affiliated: '비협약 대부업 · 개인 사채 · 세금 다수',
};

function getRecommendedSummary(ws: WizardState, nsfDetail: NsfDetailState): string {
  if (!ws.business || !ws.delinquency || !ws.debtType) return '진단 미완료';
  if (ws.debtType === 'non_affiliated') return '개인회생(법원 절차) 또는 혼합 검토';
  if (ws.business === 'eligible_biz') {
    const evalRes = evaluateNsfTrack(ws, nsfDetail);
    return evalRes ? evalRes.title : '새출발기금 확인 필요';
  }
  if (ws.delinquency === 'd30') return '신용회복위원회 신속채무조정';
  if (ws.delinquency === 'd89') return '신용회복위원회 사전채무조정';
  return '신용회복위원회 개인워크아웃';
}

function formatWon(v: number): string {
  return `${Math.round(v).toLocaleString('ko-KR')}원`;
}

export function ConsultationSummaryModal({
  isOpen,
  onClose,
  wizardState,
  nsfDetail,
  debts,
  calculatorSnapshot,
  timelineProgress,
  checkedMap,
  contactLogs,
  onCopyText,
}: ConsultationSummaryModalProps) {
  if (!isOpen) return null;

  const today = new Date().toISOString().slice(0, 10);
  const totalDebtMan = debts.reduce((sum, d) => sum + (Number(d.principalMan) || 0), 0);
  const allChecks = [...DOC_CHECKLIST_ITEMS, ...CONTACT_CHECKLIST_ITEMS];
  const doneChecks = allChecks.filter((i) => Boolean(checkedMap[i.id])).length;

  const ccrsDone = TIMELINE_DATA.ccrs.steps.filter((s) => Boolean(timelineProgress.ccrs?.[s.num])).length;
  const nsfDone = TIMELINE_DATA.nsf.steps.filter((s) => Boolean(timelineProgress.nsf?.[s.num])).length;
  const recommended = getRecommendedSummary(wizardState, nsfDetail);
  const nsfEval = evaluateNsfTrack(wizardState, nsfDetail);

  const handlePrint = () => {
    window.print();
  };

  const handleCopyAll = () => {
    const nsfLines = nsfEval
      ? [
          `- 새출발기금 유형 판별: ${nsfEval.trackLabel} (${nsfEval.agencySummary})`,
          `- 담보·무담보 구성: ${
            nsfDetail.collateral ? NSF_COLLATERAL_LABELS[nsfDetail.collateral] : '미선택'
          }`,
          ...(wizardState.delinquency === 'd90'
            ? [
                `- 재산·취약계층 구분: ${
                  nsfDetail.assetLevel ? NSF_ASSET_LABELS[nsfDetail.assetLevel] : '미선택'
                }`,
              ]
            : [
                `- 부실우려 사유: ${
                  wizardState.delinquency === 'd89' && !nsfDetail.riskReason
                    ? '31~89일 연체 (자동 충족)'
                    : nsfDetail.riskReason
                      ? NSF_RISK_REASON_LABELS[nsfDetail.riskReason]
                      : '미선택'
                }`,
              ]),
          `- 한도·업종 점검: ${
            nsfDetail.limitStatus ? NSF_LIMIT_LABELS[nsfDetail.limitStatus] : '미선택'
          }`,
          `- 감면·조정 범위: ${nsfEval.reductionSummary}`,
        ]
      : [];

    const lines = [
      `[채무조정 상담 준비 한 장 요약] (${today})`,
      '',
      `1. 내 상황 체크`,
      `- 사업자/기간: ${wizardState.business ? BUSINESS_LABELS[wizardState.business] : '미선택'}`,
      `- 연체 기간: ${wizardState.delinquency ? DELINQUENCY_LABELS[wizardState.delinquency] : '미선택'}`,
      `- 채무 유형: ${wizardState.debtType ? DEBT_TYPE_LABELS[wizardState.debtType] : '미선택'}`,
      ...nsfLines,
      `- 추천 경로: ${recommended}`,
      '',
      `2. 채무 목록 요약 (총 ${debts.length}건 / 합계 ${totalDebtMan.toLocaleString('ko-KR')}만 원)`,
      ...(debts.length
        ? debts.map(
            (d, idx) =>
              `  ${idx + 1}) ${d.creditor} (${DEBT_TYPE_META[d.debtType].label}) ${d.principalMan.toLocaleString('ko-KR')}만 원 / 연 ${d.annualRate}% / 연체 ${d.overdueDays}일`,
          )
        : ['  등록된 채무 없음']),
      '',
      `3. 예상 월 상환금 계산`,
      calculatorSnapshot
        ? `- 원금 ${calculatorSnapshot.principalMan.toLocaleString('ko-KR')}만 원 / 감면 ${calculatorSnapshot.reductionRate}% / ${calculatorSnapshot.months}개월 / 연 ${calculatorSnapshot.annualRate}% → 예상 월 납입금 ${formatWon(calculatorSnapshot.firstMonthlyWon)}`
        : '- 계산 정보 없음',
      '',
      `4. 준비 현황`,
      `- 실전 체크리스트: ${doneChecks} / ${allChecks.length} 완료`,
      `- 진행 절차: 신복위 ${ccrsDone}/4단계 · 새출발기금 ${nsfDone}/4단계`,
      '',
      `5. 최근 연락 기록 (${contactLogs.length}건)`,
      ...(contactLogs.length
        ? contactLogs
            .slice(0, 10)
            .map((l, idx) => `  ${idx + 1}) [${l.date} ${l.time}] ${l.org} — ${l.content}`)
        : ['  기록 없음']),
    ];
    onCopyText(lines.join('\n'), '상담용 요약 전체 내용이 복사되었습니다.');
  };

  return (
    <div
      className="print-only-sheet fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summaryModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="print-sheet-card bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <h2 id="summaryModalTitle" className="text-sm sm:text-base font-bold text-slate-900">
            상담용 한 장 요약 미리보기
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">전체 복사</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              인쇄 / PDF 저장
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Sheet Content */}
        <div className="p-5 sm:p-8 overflow-y-auto space-y-5 text-slate-800">
          <header className="border-b-2 border-slate-900 pb-3 flex items-end justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">채무조정 상담 준비 요약표</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                신용회복위원회(1600-5500) · 새출발기금(1660-1378) · 법률구조공단(132)
              </p>
            </div>
            <div className="text-xs font-semibold text-slate-500 shrink-0">작성일: {today}</div>
          </header>

          {/* 1. Wizard Summary */}
          <div className="print-break-inside-avoid rounded-xl border border-slate-200 p-4 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">1. 내 상황 체크 요약</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
              <div>
                <span className="text-slate-500">사업자/기간:</span>{' '}
                <strong>
                  {wizardState.business ? BUSINESS_LABELS[wizardState.business] : '미선택'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">연체 기간:</span>{' '}
                <strong>
                  {wizardState.delinquency ? DELINQUENCY_LABELS[wizardState.delinquency] : '미선택'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">채무 유형:</span>{' '}
                <strong>
                  {wizardState.debtType ? DEBT_TYPE_LABELS[wizardState.debtType] : '미선택'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">추천 경로:</span>{' '}
                <strong className="text-blue-800">{recommended}</strong>
              </div>
              {nsfEval && (
                <>
                  <div>
                    <span className="text-slate-500">판별 유형·기관:</span>{' '}
                    <strong className="text-teal-800">
                      {nsfEval.trackLabel} ({nsfEval.agencySummary})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">담보·무담보:</span>{' '}
                    <strong>
                      {nsfDetail.collateral
                        ? NSF_COLLATERAL_LABELS[nsfDetail.collateral]
                        : '미선택'}
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">감면·조정 범위:</span>{' '}
                    <strong>{nsfEval.reductionSummary}</strong>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 2. Debts Table */}
          <div className="print-break-inside-avoid rounded-xl border border-slate-200 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">2. 채권자별 채무 내역</h3>
              <span className="text-xs font-bold text-slate-700 tabular-nums">
                총 {debts.length}건 · 합계 {totalDebtMan.toLocaleString('ko-KR')}만 원
              </span>
            </div>
            {debts.length === 0 ? (
              <p className="text-xs text-slate-400">등록된 채무 내역이 없습니다.</p>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-1.5 text-left">채권자</th>
                    <th className="py-1.5 text-left">유형</th>
                    <th className="py-1.5 text-right">원금(만 원)</th>
                    <th className="py-1.5 text-right">금리</th>
                    <th className="py-1.5 text-right">연체일</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {debts.map((d) => (
                    <tr key={d.id}>
                      <td className="py-1.5 font-medium">{d.creditor}</td>
                      <td className="py-1.5">{DEBT_TYPE_META[d.debtType].label}</td>
                      <td className="py-1.5 text-right tabular-nums">
                        {d.principalMan.toLocaleString('ko-KR')}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{d.annualRate.toFixed(1)}%</td>
                      <td className="py-1.5 text-right tabular-nums">{d.overdueDays}일</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* 3. Calculator & Progress */}
          <div className="print-break-inside-avoid grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">3. 예상 상환금 시뮬레이션</h3>
              {calculatorSnapshot ? (
                <>
                  <div>
                    원금 {calculatorSnapshot.principalMan.toLocaleString('ko-KR')}만 원 · 감면{' '}
                    {calculatorSnapshot.reductionRate}% · {calculatorSnapshot.months}개월 · 연{' '}
                    {calculatorSnapshot.annualRate.toFixed(1)}%
                  </div>
                  <div className="text-sm font-bold text-teal-800 pt-0.5">
                    예상 월 납입금: {formatWon(calculatorSnapshot.firstMonthlyWon)}
                  </div>
                  <div className="text-slate-500">
                    총 상환 추정액: {formatWon(calculatorSnapshot.totalPaymentWon)}
                  </div>
                </>
              ) : (
                <p className="text-slate-400">상환금 계산기를 열어 시뮬레이션해 보세요.</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">4. 진행 및 준비 현황</h3>
              <div>
                실전 체크리스트:{' '}
                <strong>
                  {doneChecks} / {allChecks.length} 완료
                </strong>
              </div>
              <div>
                진행 절차(신복위): <strong>{ccrsDone} / 4단계</strong>
              </div>
              <div>
                진행 절차(새출발기금): <strong>{nsfDone} / 4단계</strong>
              </div>
            </div>
          </div>

          {/* 4. Contact Logs */}
          <div className="print-break-inside-avoid rounded-xl border border-slate-200 p-4 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">5. 최근 연락 기록 ({contactLogs.length}건)</h3>
            {contactLogs.length === 0 ? (
              <p className="text-xs text-slate-400">기록된 연락 내역이 없습니다.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {contactLogs.slice(0, 12).map((l) => (
                  <li key={l.id} className="border-b border-slate-100 pb-1.5">
                    <span className="font-semibold text-slate-900">{l.org}</span>{' '}
                    <span className="text-slate-500">
                      ({l.date} {l.time})
                    </span>{' '}
                    — {l.content}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-[11px] text-slate-400 pt-1">
            ※ 본 요약표는 상담 준비용 참고 자료이며, 실제 채무조정 자격·감면율·상환 일정은 공식
            기관 심사 결과에 따라 결정됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}
