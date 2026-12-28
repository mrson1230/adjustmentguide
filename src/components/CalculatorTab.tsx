import { ArrowDown, Calculator, Copy, Info, Plus, RotateCcw, Trash2, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  DEBT_TYPE_META,
  type CalculatorSnapshot,
  type DebtItem,
  type DebtItemType,
} from '../data/guideData';

type RepaymentMethod = 'equal_payment' | 'equal_principal';

interface CalculatorTabProps {
  debts: DebtItem[];
  onAddDebt: (debt: Omit<DebtItem, 'id'>) => void;
  onDeleteDebt: (id: string) => void;
  onCopyText: (text: string, successMsg?: string) => void;
  onSnapshotChange: (snapshot: CalculatorSnapshot) => void;
}

interface Preset {
  id: string;
  label: string;
  desc: string;
  principalMan: number;
  reductionRate: number;
  months: number;
  annualRate: number;
  method: RepaymentMethod;
}

const PRESETS: Preset[] = [
  {
    id: 'pre',
    label: '신속·사전채무조정 예시',
    desc: '원금 감면 없음 · 연 5% · 10년',
    principalMan: 3000,
    reductionRate: 0,
    months: 120,
    annualRate: 5.0,
    method: 'equal_payment',
  },
  {
    id: 'workout',
    label: '개인워크아웃 예시',
    desc: '감면 30% · 무이자 · 8년',
    principalMan: 5000,
    reductionRate: 30,
    months: 96,
    annualRate: 0,
    method: 'equal_payment',
  },
  {
    id: 'nsf',
    label: '새출발기금 부실차주 예시',
    desc: '감면 60% · 무이자 · 10년',
    principalMan: 8000,
    reductionRate: 60,
    months: 120,
    annualRate: 0,
    method: 'equal_payment',
  },
];

function formatWon(value: number): string {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

function formatKoreanMan(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '0원';
  const rounded = Math.round(man);
  const eok = Math.floor(rounded / 10000);
  const rest = rounded % 10000;
  if (eok > 0 && rest > 0) return `${eok}억 ${rest.toLocaleString('ko-KR')}만 원`;
  if (eok > 0) return `${eok}억 원`;
  return `${rest.toLocaleString('ko-KR')}만 원`;
}

function calculateLoan(
  principalWon: number,
  months: number,
  annualRatePct: number,
  method: RepaymentMethod,
) {
  const safePrincipal = Math.max(0, principalWon);
  const safeMonths = Math.max(1, Math.round(months));
  const monthlyRate = Math.max(0, annualRatePct) / 100 / 12;

  if (safePrincipal === 0) {
    return {
      firstMonthly: 0,
      lastMonthly: 0,
      avgMonthly: 0,
      totalInterest: 0,
      totalPayment: 0,
    };
  }

  if (monthlyRate === 0) {
    const monthly = safePrincipal / safeMonths;
    return {
      firstMonthly: monthly,
      lastMonthly: monthly,
      avgMonthly: monthly,
      totalInterest: 0,
      totalPayment: safePrincipal,
    };
  }

  if (method === 'equal_payment') {
    const factor = Math.pow(1 + monthlyRate, safeMonths);
    const monthly = (safePrincipal * monthlyRate * factor) / (factor - 1);
    const totalPayment = monthly * safeMonths;
    const totalInterest = totalPayment - safePrincipal;
    return {
      firstMonthly: monthly,
      lastMonthly: monthly,
      avgMonthly: monthly,
      totalInterest,
      totalPayment,
    };
  }

  const principalPart = safePrincipal / safeMonths;
  const firstMonthly = principalPart + safePrincipal * monthlyRate;
  const lastMonthly = principalPart + principalPart * monthlyRate;
  const totalInterest = (safePrincipal * monthlyRate * (safeMonths + 1)) / 2;
  const totalPayment = safePrincipal + totalInterest;
  return {
    firstMonthly,
    lastMonthly,
    avgMonthly: totalPayment / safeMonths,
    totalInterest,
    totalPayment,
  };
}

export function CalculatorTab({
  debts,
  onAddDebt,
  onDeleteDebt,
  onCopyText,
  onSnapshotChange,
}: CalculatorTabProps) {
  // Debt manager form state
  const [creditor, setCreditor] = useState('');
  const [debtType, setDebtType] = useState<DebtItemType>('credit');
  const [debtPrincipal, setDebtPrincipal] = useState('');
  const [debtRate, setDebtRate] = useState('6.5');
  const [debtOverdue, setDebtOverdue] = useState('0');

  // Calculator state
  const [principalMan, setPrincipalMan] = useState<number>(5000);
  const [reductionRate, setReductionRate] = useState<number>(30);
  const [months, setMonths] = useState<number>(96);
  const [annualRate, setAnnualRate] = useState<number>(0);
  const [method, setMethod] = useState<RepaymentMethod>('equal_payment');

  const debtTotals = useMemo(() => {
    let totalMan = 0;
    let unsecuredMan = 0;
    let collateralMan = 0;
    let weightedRateSum = 0;
    let maxOverdue = 0;
    let hasNonAffiliated = false;

    for (const d of debts) {
      const p = Math.max(0, Number(d.principalMan) || 0);
      totalMan += p;
      if (d.debtType === 'collateral') {
        collateralMan += p;
      } else {
        unsecuredMan += p;
      }
      if (d.debtType === 'non_affiliated') hasNonAffiliated = true;
      weightedRateSum += p * (Number(d.annualRate) || 0);
      if ((Number(d.overdueDays) || 0) > maxOverdue) {
        maxOverdue = Math.round(Number(d.overdueDays) || 0);
      }
    }

    const weightedAvgRate = totalMan > 0 ? Math.round((weightedRateSum / totalMan) * 10) / 10 : 0;
    return { totalMan, unsecuredMan, collateralMan, weightedAvgRate, maxOverdue, hasNonAffiliated };
  }, [debts]);

  const clampPrincipal = (val: number) =>
    Number.isNaN(val) ? 0 : Math.min(150000, Math.max(0, val));
  const clampReduction = (val: number) =>
    Number.isNaN(val) ? 0 : Math.min(90, Math.max(0, val));
  const clampMonths = (val: number) =>
    Number.isNaN(val) ? 12 : Math.min(240, Math.max(1, val));
  const clampRate = (val: number) =>
    Number.isNaN(val) ? 0 : Math.min(20, Math.max(0, Math.round(val * 10) / 10));

  const calc = useMemo(() => {
    const originalPrincipalWon = principalMan * 10000;
    const reducedAmountWon = originalPrincipalWon * (reductionRate / 100);
    const adjustedPrincipalWon = Math.max(0, originalPrincipalWon - reducedAmountWon);

    const adjusted = calculateLoan(adjustedPrincipalWon, months, annualRate, method);
    const original = calculateLoan(originalPrincipalWon, months, annualRate, method);

    const totalBaseForChart = Math.max(1, originalPrincipalWon + adjusted.totalInterest);
    const reducedPct = (reducedAmountWon / totalBaseForChart) * 100;
    const principalPct = (adjustedPrincipalWon / totalBaseForChart) * 100;
    const interestPct = (adjusted.totalInterest / totalBaseForChart) * 100;

    return {
      originalPrincipalWon,
      reducedAmountWon,
      adjustedPrincipalWon,
      adjusted,
      original,
      monthlySaving: Math.max(0, original.avgMonthly - adjusted.avgMonthly),
      reducedPct,
      principalPct,
      interestPct,
    };
  }, [principalMan, reductionRate, months, annualRate, method]);

  useEffect(() => {
    onSnapshotChange({
      principalMan,
      reductionRate,
      months,
      annualRate,
      method,
      firstMonthlyWon: calc.adjusted.firstMonthly,
      totalPaymentWon: calc.adjusted.totalPayment,
    });
  }, [principalMan, reductionRate, months, annualRate, method, calc.adjusted.firstMonthly, calc.adjusted.totalPayment, onSnapshotChange]);

  const handleAddDebtSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanCreditor = creditor.trim();
    const cleanPrincipal = Number(debtPrincipal);
    if (!cleanCreditor || Number.isNaN(cleanPrincipal) || cleanPrincipal <= 0) return;

    onAddDebt({
      creditor: cleanCreditor.slice(0, 60),
      debtType,
      principalMan: Math.min(150000, Math.max(0, cleanPrincipal)),
      annualRate: Math.min(30, Math.max(0, Number(debtRate) || 0)),
      overdueDays: Math.min(9999, Math.max(0, Math.round(Number(debtOverdue) || 0))),
    });
    setCreditor('');
    setDebtPrincipal('');
    setDebtOverdue('0');
  };

  const applyDebtsToCalculator = (useZeroInterest: boolean) => {
    if (debtTotals.totalMan <= 0) return;
    setPrincipalMan(clampPrincipal(Math.round(debtTotals.totalMan)));
    setAnnualRate(useZeroInterest ? 0 : clampRate(debtTotals.weightedAvgRate));
    if (debtTotals.maxOverdue >= 90) {
      setReductionRate(30);
      setMonths(96);
    } else if (debtTotals.maxOverdue >= 31) {
      setReductionRate(0);
      setMonths(120);
    } else {
      setReductionRate(0);
      setMonths(120);
    }
    const calcEl = document.getElementById('calculator-controls');
    if (calcEl) calcEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const yearsText =
    months % 12 === 0
      ? `${months / 12}년 (${months}개월)`
      : `${Math.floor(months / 12)}년 ${months % 12}개월 (${months}개월)`;

  const applyPreset = (p: Preset) => {
    setPrincipalMan(p.principalMan);
    setReductionRate(p.reductionRate);
    setMonths(p.months);
    setAnnualRate(p.annualRate);
    setMethod(p.method);
  };

  const handleReset = () => {
    setPrincipalMan(5000);
    setReductionRate(30);
    setMonths(96);
    setAnnualRate(0);
    setMethod('equal_payment');
  };

  const handleCopySummary = () => {
    const monthlyLine =
      method === 'equal_principal' && calc.adjusted.firstMonthly !== calc.adjusted.lastMonthly
        ? `첫 달 ${formatWon(calc.adjusted.firstMonthly)} ~ 마지막 달 ${formatWon(calc.adjusted.lastMonthly)} (월 평균 ${formatWon(calc.adjusted.avgMonthly)})`
        : formatWon(calc.adjusted.firstMonthly);

    const lines = [
      '[채무조정 예상 월 상환금 계산 결과]',
      '',
      `• 기존 채무 원금: ${formatKoreanMan(principalMan)} (${formatWon(calc.originalPrincipalWon)})`,
      `• 적용 감면율: ${reductionRate}% (추정 감면액 ${formatWon(calc.reducedAmountWon)})`,
      `• 감면 후 추정 원금: ${formatWon(calc.adjustedPrincipalWon)}`,
      `• 상환 기간 / 방식: ${yearsText} / ${method === 'equal_payment' ? '원리금균등' : '원금균등'}`,
      `• 적용 연 이자율: ${annualRate.toFixed(1)}%`,
      '',
      `▶ 예상 월 납입금: ${monthlyLine}`,
      `▶ 예상 총 이자: ${formatWon(calc.adjusted.totalInterest)}`,
      `▶ 감면 후 총 상환 추정액: ${formatWon(calc.adjusted.totalPayment)}`,
      '',
      '※ 단순 참고용 시뮬레이션이며, 실제 감면율·이자율·상환 기간은 공식 기관 심사 결과에 따라 달라집니다.',
    ];
    onCopyText(lines.join('\n'), '계산 결과 요약이 클립보드에 복사되었습니다.');
  };

  const overUnsecuredLimit = debtTotals.unsecuredMan > 50000;
  const overCollateralLimit = debtTotals.collateralMan > 100000;
  const overTotalLimit = debtTotals.totalMan > 150000;

  return (
    <section className="tab-fade-in space-y-5">
      {/* Debt List Manager Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-teal-50 text-teal-700 border border-teal-200/70">
                <Wallet className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                내 채무 목록 관리
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              채권자별로 정리해 두면 합계·평균 금리가 계산되고 아래 상환금 계산기에 바로 연동됩니다.
            </p>
          </div>
          {debts.length > 0 && (
            <div className="flex flex-wrap gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => applyDebtsToCalculator(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white transition-colors cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                계산기 연동 (무이자)
              </button>
              <button
                type="button"
                onClick={() => applyDebtsToCalculator(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-teal-300 text-teal-800 hover:bg-teal-50 transition-colors cursor-pointer"
              >
                평균 금리 반영
              </button>
            </div>
          )}
        </div>

        {/* Add Debt Form */}
        <form
          onSubmit={handleAddDebtSubmit}
          className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-slate-50 p-4 rounded-xl border border-slate-200/80"
        >
          <div className="sm:col-span-3">
            <label htmlFor="debtCreditor" className="block text-[11px] font-semibold text-slate-600 mb-1">
              채권자 / 금융사
            </label>
            <input
              id="debtCreditor"
              type="text"
              required
              maxLength={60}
              value={creditor}
              onChange={(e) => setCreditor(e.target.value)}
              placeholder="예: OO은행, OO카드"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="debtType" className="block text-[11px] font-semibold text-slate-600 mb-1">
              채무 유형
            </label>
            <select
              id="debtType"
              value={debtType}
              onChange={(e) => setDebtType(e.target.value as DebtItemType)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            >
              <option value="credit">신용·가계</option>
              <option value="business">사업자·보증</option>
              <option value="collateral">담보대출</option>
              <option value="non_affiliated">비협약·개인</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="debtPrincipal" className="block text-[11px] font-semibold text-slate-600 mb-1">
              원금 (만 원)
            </label>
            <input
              id="debtPrincipal"
              type="number"
              required
              min={1}
              max={150000}
              value={debtPrincipal}
              onChange={(e) => setDebtPrincipal(e.target.value)}
              placeholder="예: 1500"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="debtRate" className="block text-[11px] font-semibold text-slate-600 mb-1">
              연 금리 (%)
            </label>
            <input
              id="debtRate"
              type="number"
              min={0}
              max={30}
              step={0.1}
              value={debtRate}
              onChange={(e) => setDebtRate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="debtOverdue" className="block text-[11px] font-semibold text-slate-600 mb-1">
              연체일수 (일)
            </label>
            <div className="flex gap-2">
              <input
                id="debtOverdue"
                type="number"
                min={0}
                max={9999}
                value={debtOverdue}
                onChange={(e) => setDebtOverdue(e.target.value)}
                className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
              <button
                type="submit"
                className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                추가
              </button>
            </div>
          </div>
        </form>

        {/* Debt Totals & List */}
        {debts.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-400">
            아직 등록된 채무 내역이 없습니다. 위 양식에 금융사별 원금을 입력하면 자동으로 합계와
            계산기 연동이 활성화됩니다.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div className="text-[11px] font-semibold text-slate-500">총 채무 원금</div>
                <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatKoreanMan(debtTotals.totalMan)}
                </div>
              </div>
              <div className="rounded-xl bg-blue-50/60 border border-blue-200/70 p-3">
                <div className="text-[11px] font-semibold text-blue-700">무담보 합계</div>
                <div className="text-sm sm:text-base font-bold text-blue-900 mt-0.5 tabular-nums">
                  {formatKoreanMan(debtTotals.unsecuredMan)}
                </div>
              </div>
              <div className="rounded-xl bg-teal-50/60 border border-teal-200/70 p-3">
                <div className="text-[11px] font-semibold text-teal-700">가중 평균 금리</div>
                <div className="text-sm sm:text-base font-bold text-teal-900 mt-0.5 tabular-nums">
                  연 {debtTotals.weightedAvgRate.toFixed(1)}%
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/60 border border-amber-200/70 p-3">
                <div className="text-[11px] font-semibold text-amber-800">최장 연체일수</div>
                <div className="text-sm sm:text-base font-bold text-amber-950 mt-0.5 tabular-nums">
                  {debtTotals.maxOverdue}일
                </div>
              </div>
            </div>

            {(overTotalLimit || overUnsecuredLimit || overCollateralLimit || debtTotals.hasNonAffiliated) && (
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-3 text-xs text-amber-950 leading-relaxed">
                {overTotalLimit || overUnsecuredLimit || overCollateralLimit ? (
                  <p>
                    <strong>한도 안내:</strong> 신복위·새출발기금 일반 한도(총 15억 / 무담보 5억 /
                    담보 10억 원)를 초과한 항목이 있습니다.{' '}
                    <strong>개인회생(무담보 10억 · 담보 15억 원 이하)</strong>도 함께 비교해 보세요.
                  </p>
                ) : (
                  <p>
                    <strong>비협약 채무 안내:</strong> 비협약·개인 채무가 포함되어 있어 신복위·새출발기금만으로
                    전액 조정이 어려울 수 있습니다.
                  </p>
                )}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm min-w-[480px]">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-3.5 py-2.5">채권자</th>
                    <th className="px-3.5 py-2.5">유형</th>
                    <th className="px-3.5 py-2.5 text-right">원금</th>
                    <th className="px-3.5 py-2.5 text-right">금리</th>
                    <th className="px-3.5 py-2.5 text-right">연체</th>
                    <th className="px-3.5 py-2.5 text-center w-14">삭제</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {debts.map((item) => {
                    const meta = DEBT_TYPE_META[item.debtType];
                    return (
                      <tr key={item.id}>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {item.creditor}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-slate-800">
                          {formatKoreanMan(item.principalMan)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                          {item.annualRate.toFixed(1)}%
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                          {item.overdueDays}일
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteDebt(item.id)}
                            aria-label={`${item.creditor} 삭제`}
                            className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Monthly Repayment Calculator */}
      <div
        id="calculator-controls"
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70">
                <Calculator className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                예상 월 상환금 계산기
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5">
              채무 원금, 감면율, 상환 기간, 이자율을 조정해 예상 월 납입금과 총 상환액을 간편하게
              가늠해 보세요.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            기본값 복원
          </button>
        </div>

        {/* Presets */}
        <div className="mt-5">
          <div className="text-xs font-semibold text-slate-500 mb-2">빠른 예시 불러오기</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className="text-left p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-300 transition-colors cursor-pointer"
              >
                <div className="text-xs sm:text-sm font-bold text-slate-900">{p.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{p.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-column Layout */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Inputs */}
          <div className="lg:col-span-7 space-y-5">
            {/* Principal */}
            <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="calcPrincipal" className="text-sm font-bold text-slate-900">
                  기존 채무 원금 (만 원)
                </label>
                <span className="text-sm font-bold text-blue-700 tabular-nums">
                  {formatKoreanMan(principalMan)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="calcPrincipal"
                  type="number"
                  min={0}
                  max={150000}
                  step={100}
                  value={principalMan}
                  onChange={(e) => setPrincipalMan(clampPrincipal(Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                />
                <span className="text-xs font-semibold text-slate-500 shrink-0">만 원</span>
              </div>
              <input
                type="range"
                aria-label="채무 원금 슬라이더"
                min={100}
                max={30000}
                step={100}
                value={Math.min(30000, Math.max(100, principalMan))}
                onChange={(e) => setPrincipalMan(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {[1000, 3000, 5000, 10000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setPrincipalMan(v)}
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                  >
                    {formatKoreanMan(v)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPrincipalMan((prev) => clampPrincipal(prev + 1000))}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 transition-colors cursor-pointer"
                >
                  +1,000만
                </button>
              </div>
            </div>

            {/* Reduction Rate */}
            <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="calcReduction" className="text-sm font-bold text-slate-900">
                  추정 원금 감면율 (%)
                </label>
                <span className="text-sm font-bold text-teal-700 tabular-nums">
                  {reductionRate}% 감면 (−{formatWon(calc.reducedAmountWon)})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="calcReduction"
                  type="number"
                  min={0}
                  max={90}
                  step={1}
                  value={reductionRate}
                  onChange={(e) => setReductionRate(clampReduction(Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                />
                <span className="text-xs font-semibold text-slate-500 shrink-0">%</span>
              </div>
              <input
                type="range"
                aria-label="원금 감면율 슬라이더"
                min={0}
                max={90}
                step={1}
                value={reductionRate}
                onChange={(e) => setReductionRate(Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {[0, 15, 30, 50, 60, 80, 90].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setReductionRate(v)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      reductionRate === v
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {v === 0 ? '감면 없음(0%)' : `${v}%`}
                  </button>
                ))}
              </div>
            </div>

            {/* Months & Interest Rate */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="calcMonths" className="text-sm font-bold text-slate-900">
                    상환 기간
                  </label>
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {months % 12 === 0 ? `${months / 12}년` : `${months}개월`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="calcMonths"
                    type="number"
                    min={1}
                    max={240}
                    step={1}
                    value={months}
                    onChange={(e) => setMonths(clampMonths(Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                  />
                  <span className="text-xs font-semibold text-slate-500 shrink-0">개월</span>
                </div>
                <input
                  type="range"
                  aria-label="상환 기간 슬라이더"
                  min={12}
                  max={240}
                  step={6}
                  value={Math.max(12, months)}
                  onChange={(e) => setMonths(Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { m: 36, l: '3년' },
                    { m: 60, l: '5년' },
                    { m: 96, l: '8년' },
                    { m: 120, l: '10년' },
                    { m: 240, l: '20년' },
                  ].map((item) => (
                    <button
                      key={item.m}
                      type="button"
                      onClick={() => setMonths(item.m)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        months === item.m
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {item.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="calcRate" className="text-sm font-bold text-slate-900">
                    조정 후 연 이자율
                  </label>
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    연 {annualRate.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="calcRate"
                    type="number"
                    min={0}
                    max={20}
                    step={0.1}
                    value={annualRate}
                    onChange={(e) => setAnnualRate(clampRate(Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600"
                  />
                  <span className="text-xs font-semibold text-slate-500 shrink-0">%</span>
                </div>
                <input
                  type="range"
                  aria-label="연 이자율 슬라이더"
                  min={0}
                  max={15}
                  step={0.1}
                  value={Math.min(15, annualRate)}
                  onChange={(e) => setAnnualRate(Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { r: 0, l: '0% 무이자' },
                    { r: 3.0, l: '3%' },
                    { r: 5.0, l: '5%' },
                    { r: 7.5, l: '7.5%' },
                  ].map((item) => (
                    <button
                      key={item.r}
                      type="button"
                      onClick={() => setAnnualRate(item.r)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        annualRate === item.r
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {item.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Repayment Method */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
              <span className="text-xs sm:text-sm font-semibold text-slate-700">상환 방식</span>
              <div
                className="inline-flex rounded-lg bg-slate-200/80 p-1"
                role="group"
                aria-label="상환 방식 선택"
              >
                <button
                  type="button"
                  onClick={() => setMethod('equal_payment')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    method === 'equal_payment'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  원리금균등
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('equal_principal')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    method === 'equal_principal'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  원금균등
                </button>
              </div>
            </div>
          </div>

          {/* Results Summary Card */}
          <div className="lg:col-span-5 rounded-2xl border-2 border-teal-200 bg-gradient-to-b from-teal-50/80 to-white p-5 sm:p-6 space-y-5">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800">
                단순 추정 결과
              </span>
              <div className="mt-2.5 text-xs font-semibold text-slate-500">
                {method === 'equal_principal' && annualRate > 0
                  ? '예상 첫 달 납입금 (매월 점차 감소)'
                  : '예상 월 납입금'}
              </div>
              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-0.5 tabular-nums">
                {formatWon(calc.adjusted.firstMonthly)}
              </div>
              {method === 'equal_principal' && annualRate > 0 && (
                <div className="text-xs text-slate-600 mt-1 tabular-nums">
                  마지막 달 {formatWon(calc.adjusted.lastMonthly)} · 월 평균{' '}
                  <strong>{formatWon(calc.adjusted.avgMonthly)}</strong>
                </div>
              )}
              <div className="text-xs text-slate-500 mt-1">{yearsText} 분할상환 기준</div>
            </div>

            {/* Visual Proportion Bar */}
            <div>
              <div className="flex h-3 w-full rounded-full overflow-hidden bg-slate-100">
                {calc.reducedPct > 0 && (
                  <div
                    className="bg-emerald-400 transition-all duration-300"
                    style={{ width: `${calc.reducedPct}%` }}
                    title="감면 추정액"
                  />
                )}
                {calc.principalPct > 0 && (
                  <div
                    className="bg-teal-600 transition-all duration-300"
                    style={{ width: `${calc.principalPct}%` }}
                    title="감면 후 원금"
                  />
                )}
                {calc.interestPct > 0 && (
                  <div
                    className="bg-blue-500 transition-all duration-300"
                    style={{ width: `${calc.interestPct}%` }}
                    title="총 이자"
                  />
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  감면액
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-teal-600" />
                  납부 원금
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  총 이자
                </span>
              </div>
            </div>

            {/* Breakdown */}
            <dl className="space-y-2.5 text-sm border-t border-teal-200/70 pt-4">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">기존 채무 원금</dt>
                <dd className="font-semibold text-slate-800 tabular-nums">
                  {formatWon(calc.originalPrincipalWon)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-emerald-700 font-medium">
                  예상 원금 감면액 ({reductionRate}%)
                </dt>
                <dd className="font-bold text-emerald-700 tabular-nums">
                  −{formatWon(calc.reducedAmountWon)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">감면 후 추정 원금</dt>
                <dd className="font-bold text-slate-900 tabular-nums">
                  {formatWon(calc.adjustedPrincipalWon)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-600">예상 총 이자</dt>
                <dd className="font-semibold text-blue-700 tabular-nums">
                  +{formatWon(calc.adjusted.totalInterest)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200">
                <dt className="font-bold text-slate-900">감면 후 총 상환 추정액</dt>
                <dd className="font-bold text-base text-teal-800 tabular-nums">
                  {formatWon(calc.adjusted.totalPayment)}
                </dd>
              </div>
            </dl>

            {reductionRate > 0 && (
              <div className="rounded-xl bg-white border border-emerald-200/80 p-3 text-xs text-emerald-900 leading-relaxed">
                동일 기간·이자율로 감면 없이 상환할 때(월 평균{' '}
                <strong className="tabular-nums">{formatWon(calc.original.avgMonthly)}</strong>)보다
                매월 약 <strong className="tabular-nums">{formatWon(calc.monthlySaving)}</strong>{' '}
                줄어드는 것으로 추정됩니다.
              </div>
            )}

            <button
              type="button"
              onClick={handleCopySummary}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
              계산 결과 요약 복사
            </button>
          </div>
        </div>

        {/* Notice */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            이 계산기는 이해를 돕기 위한 <strong>단순 시뮬레이션</strong>입니다. 실제 원금 감면율,
            적용 이자율, 거치기간(최대 3년 등), 변제기간 및 최저 생계비 기준은 개인의 소득·보유
            재산·채무 상각 여부에 따라 달라지며, 공식 기관(신복위 1600-5500 / 새출발기금 1660-1378)
            심사로 최종 확정됩니다.
          </span>
        </div>
      </div>
    </section>
  );
}
