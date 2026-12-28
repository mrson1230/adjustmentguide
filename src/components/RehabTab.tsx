import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Info,
  RotateCcw,
  Scale,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { MEDIAN_INCOME_2026, type DebtItem } from '../data/guideData';

interface RehabTabProps {
  debts: DebtItem[];
  onCopyPhone: (phone: string) => void;
  onCopyText: (text: string, successMsg?: string) => void;
}

type IncomeType = 'salary' | 'business' | 'none';
type DischargeHistory = 'none' | 'within_5y' | 'over_5y';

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

export function RehabTab({ debts, onCopyPhone, onCopyText }: RehabTabProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Eligibility inputs
  const [incomeType, setIncomeType] = useState<IncomeType>('salary');
  const [unsecuredMan, setUnsecuredMan] = useState<number>(6000);
  const [collateralMan, setCollateralMan] = useState<number>(0);
  const [dischargeHistory, setDischargeHistory] = useState<DischargeHistory>('none');
  const [hasNonExemptDebt, setHasNonExemptDebt] = useState<boolean>(false);

  // Step 2: 2026 Median Income & Living Expense
  const [monthlyIncomeMan, setMonthlyIncomeMan] = useState<number>(280);
  const [household, setHousehold] = useState<number>(1);
  const [extraHousingMan, setExtraHousingMan] = useState<number>(0);
  const [extraMedicalMan, setExtraMedicalMan] = useState<number>(0);
  const [extraEduMan, setExtraEduMan] = useState<number>(0);

  // Step 3: Liquidation Value & Repayment Period
  const [netAssetMan, setNetAssetMan] = useState<number>(500);
  const [repaymentMonths, setRepaymentMonths] = useState<36 | 60>(36);

  const importFromDebtList = () => {
    let u = 0;
    let c = 0;
    for (const d of debts) {
      if (d.debtType === 'collateral') c += Number(d.principalMan) || 0;
      else u += Number(d.principalMan) || 0;
    }
    setUnsecuredMan(Math.round(u));
    setCollateralMan(Math.round(c));
  };

  const resetAll = () => {
    setStep(1);
    setIncomeType('salary');
    setUnsecuredMan(6000);
    setCollateralMan(0);
    setDischargeHistory('none');
    setHasNonExemptDebt(false);
    setMonthlyIncomeMan(280);
    setHousehold(1);
    setExtraHousingMan(0);
    setExtraMedicalMan(0);
    setExtraEduMan(0);
    setNetAssetMan(500);
    setRepaymentMonths(36);
  };

  const result = useMemo(() => {
    const medianRow =
      MEDIAN_INCOME_2026.find((r) => r.household === household) ?? MEDIAN_INCOME_2026[0];

    const monthlyIncomeWon = Math.max(0, monthlyIncomeMan) * 10000;
    const baseLivingWon = medianRow.living60;
    const extraLivingWon =
      (Math.max(0, extraHousingMan) +
        Math.max(0, extraMedicalMan) +
        Math.max(0, extraEduMan)) *
      10000;
    const totalLivingWon = baseLivingWon + extraLivingWon;
    const rawDisposableWon = monthlyIncomeWon - totalLivingWon;
    const disposableWon = Math.max(0, rawDisposableWon);

    const unsecuredWon = Math.max(0, unsecuredMan) * 10000;
    const collateralWon = Math.max(0, collateralMan) * 10000;
    const netAssetWon = Math.max(0, netAssetMan) * 10000;

    // Eligibility checks
    const hasIncome = incomeType !== 'none' && monthlyIncomeWon > 0;
    const withinUnsecuredLimit = unsecuredWon <= 100000 * 10000; // 10억 원
    const withinCollateralLimit = collateralWon <= 150000 * 10000; // 15억 원
    const hasDebt = unsecuredWon > 0;
    const assetBelowDebt = netAssetWon < unsecuredWon;
    const dischargeOk = dischargeHistory !== 'within_5y';
    const disposablePositive = disposableWon > 0;

    const blockers: string[] = [];
    if (!hasIncome) blockers.push('계속·반복적 소득이 없으면 개인회생 대신 개인파산 검토가 필요합니다.');
    if (!withinUnsecuredLimit) blockers.push('무담보 채무가 법정 한도(10억 원)를 초과했습니다.');
    if (!withinCollateralLimit) blockers.push('담보 채무가 법정 한도(15억 원)를 초과했습니다.');
    if (!hasDebt) blockers.push('조정 대상 무담보 채무 금액을 1만 원 이상 입력해 주세요.');
    if (!dischargeOk)
      blockers.push('최근 5년 이내 면책(개인파산·회생)을 받은 경우 재신청이 제한될 수 있습니다.');

    const warnings: string[] = [];
    if (hasDebt && !assetBelowDebt) {
      warnings.push(
        '보유 순재산이 무담보 채무 이상이면 개인회생 실익이 없거나 기각될 수 있습니다.',
      );
    }
    if (hasIncome && !disposablePositive) {
      warnings.push(
        '월 소득이 2026년 기본 최저생계비(중위소득 60%) 이하입니다. 추가 생계비 조정 또는 개인파산 가능성을 상담해 보세요.',
      );
    }
    if (hasNonExemptDebt) {
      warnings.push(
        '세금·4대보험·양육비·벌금 등 비면책 채권은 면책 대상에서 제외되어 전액 변제해야 합니다.',
      );
    }

    // Court liquidation value principle (청산가치 보장)
    const totalByIncomeWon = disposableWon * repaymentMonths;
    const liquidationTriggered = unsecuredWon > 0 && netAssetWon > totalByIncomeWon;
    const estimatedTotalRepayWon = Math.min(
      unsecuredWon,
      Math.max(totalByIncomeWon, netAssetWon),
    );
    const estimatedMonthlyRepayWon = repaymentMonths > 0 ? estimatedTotalRepayWon / repaymentMonths : 0;
    const estimatedExemptionWon = Math.max(0, unsecuredWon - estimatedTotalRepayWon);
    const exemptionPct =
      unsecuredWon > 0 ? Math.min(100, Math.max(0, (estimatedExemptionWon / unsecuredWon) * 100)) : 0;
    const repayPct = unsecuredWon > 0 ? 100 - exemptionPct : 0;

    let eligibilityGrade: 'eligible' | 'caution' | 'ineligible' = 'eligible';
    if (blockers.length > 0) eligibilityGrade = 'ineligible';
    else if (warnings.length > 0 || liquidationTriggered) eligibilityGrade = 'caution';

    return {
      medianRow,
      monthlyIncomeWon,
      baseLivingWon,
      extraLivingWon,
      totalLivingWon,
      rawDisposableWon,
      disposableWon,
      unsecuredWon,
      collateralWon,
      netAssetWon,
      totalByIncomeWon,
      liquidationTriggered,
      estimatedTotalRepayWon,
      estimatedMonthlyRepayWon,
      estimatedExemptionWon,
      exemptionPct,
      repayPct,
      blockers,
      warnings,
      eligibilityGrade,
    };
  }, [
    incomeType,
    unsecuredMan,
    collateralMan,
    dischargeHistory,
    hasNonExemptDebt,
    monthlyIncomeMan,
    household,
    extraHousingMan,
    extraMedicalMan,
    extraEduMan,
    netAssetMan,
    repaymentMonths,
  ]);

  const handleCopySummary = () => {
    const statusText =
      result.eligibilityGrade === 'eligible'
        ? '신청 요건 충족 가능성 높음'
        : result.eligibilityGrade === 'caution'
          ? '조건부 검토 필요'
          : '요건 보완 또는 대안 절차 검토 필요';

    const lines = [
      '[개인회생 자격 자가진단 및 가용소득 산정 요약]',
      '',
      `• 진단 결과: ${statusText}`,
      `• 소득 유형 / 세후 월 소득: ${
        incomeType === 'salary' ? '근로·급여' : incomeType === 'business' ? '사업·프리랜서' : '소득 없음'
      } / ${formatWon(result.monthlyIncomeWon)}`,
      `• 채무: 무담보 ${formatKoreanMan(unsecuredMan)} · 담보 ${formatKoreanMan(collateralMan)}`,
      `• 가구원 수: ${household}인가구 (2026 중위소득 60%: ${formatWon(result.baseLivingWon)})`,
      `• 인정 생계비 합계: ${formatWon(result.totalLivingWon)} (추가 생계비 ${formatWon(result.extraLivingWon)})`,
      `• 예상 월 가용소득: ${formatWon(result.disposableWon)}`,
      `• 보유 순재산(청산가치): ${formatKoreanMan(netAssetMan)}`,
      `• 선택 변제기간: ${repaymentMonths}개월 (${repaymentMonths / 12}년)`,
      '',
      `▶ 예상 월 변제금: ${formatWon(result.estimatedMonthlyRepayWon)}`,
      `▶ 예상 총 변제금: ${formatWon(result.estimatedTotalRepayWon)} (${result.repayPct.toFixed(1)}%)`,
      `▶ 예상 면책(탕감)액: ${formatWon(result.estimatedExemptionWon)} (${result.exemptionPct.toFixed(1)}%)`,
      '',
      '📞 무료 법률 상담: 대한법률구조공단 국번없이 132',
      '※ 2026년 기준 중위소득 60% 기반의 참고용 모의 계산이며, 최종 인가·면책률은 회생법원 심사 결과에 따라 달라집니다.',
    ];
    onCopyText(lines.join('\n'), '개인회생 자가진단 요약이 클립보드에 복사되었습니다.');
  };

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                <Scale className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                개인회생 자격 자가진단 &amp; 가용소득 계산기
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5">
              2026년 기준 중위소득 60%와 청산가치 보장의 원칙을 반영해 예상 월 변제금과 면책(탕감)률을
              간편하게 점검해 보세요.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAll}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            초기화
          </button>
        </div>

        {/* Stepper Header */}
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            { n: 1 as const, label: '자격 · 채무 점검' },
            { n: 2 as const, label: '중위소득 · 생계비' },
            { n: 3 as const, label: '청산가치 · 면책률' },
          ].map((item) => {
            const active = step === item.n;
            const passed = step > item.n;
            return (
              <button
                key={item.n}
                type="button"
                onClick={() => setStep(item.n)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
                    : passed
                      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : passed
                        ? 'bg-indigo-200 text-indigo-900'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {item.n}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main 2-column Wizard + Live Result */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Step Panel */}
          <div className="lg:col-span-7 space-y-5">
            {step === 1 && (
              <div className="space-y-4 tab-fade-in">
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      1. 계속·반복적인 소득이 있나요?
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'salary' as const, title: '근로·급여소득', sub: '직장인·일용직 포함' },
                      { id: 'business' as const, title: '영업·프리랜서', sub: '자영업·특고·배달 등' },
                      { id: 'none' as const, title: '현재 소득 없음', sub: '개인파산 검토 대상' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setIncomeType(opt.id)}
                        className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                          incomeType === opt.id
                            ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-100'
                            : 'border-slate-200 bg-white hover:border-indigo-300'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold text-slate-900">
                          {opt.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      2. 총 채무 금액 (한도 확인)
                    </h3>
                    {debts.length > 0 && (
                      <button
                        type="button"
                        onClick={importFromDebtList}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 cursor-pointer"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        내 채무 목록 불러오기
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="rehabUnsecured"
                        className="block text-[11px] font-semibold text-slate-600 mb-1"
                      >
                        무담보 채무 (한도 10억 원)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="rehabUnsecured"
                          type="number"
                          min={0}
                          max={200000}
                          step={100}
                          value={unsecuredMan}
                          onChange={(e) => setUnsecuredMan(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                        <span className="text-xs text-slate-500 shrink-0">만 원</span>
                      </div>
                      <div className="text-[11px] text-indigo-700 font-semibold mt-1 tabular-nums">
                        {formatKoreanMan(unsecuredMan)}
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="rehabCollateral"
                        className="block text-[11px] font-semibold text-slate-600 mb-1"
                      >
                        담보 채무 (한도 15억 원)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="rehabCollateral"
                          type="number"
                          min={0}
                          max={250000}
                          step={100}
                          value={collateralMan}
                          onChange={(e) => setCollateralMan(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                        <span className="text-xs text-slate-500 shrink-0">만 원</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {formatKoreanMan(collateralMan)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    3. 과거 면책 이력 및 비면책 채권 여부
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'none' as const, label: '면책 이력 없음' },
                      { id: 'over_5y' as const, label: '5년 초과 경과' },
                      { id: 'within_5y' as const, label: '5년 이내 면책' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDischargeHistory(opt.id)}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          dischargeHistory === opt.id
                            ? opt.id === 'within_5y'
                              ? 'bg-red-50 border-red-400 text-red-800'
                              : 'bg-indigo-700 border-indigo-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={hasNonExemptDebt}
                      onChange={(e) => setHasNonExemptDebt(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                    />
                    <span>세금·4대보험·양육비·벌금 등 비면책 채권이 포함되어 있음</span>
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    다음: 중위소득 · 생계비 산정 →
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4 tab-fade-in">
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="rehabIncome" className="text-sm font-bold text-slate-900">
                      세후 월 평균 소득 (만 원)
                    </label>
                    <span className="text-sm font-bold text-indigo-700 tabular-nums">
                      {formatWon(result.monthlyIncomeWon)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="rehabIncome"
                      type="number"
                      min={0}
                      max={3000}
                      step={5}
                      value={monthlyIncomeMan}
                      onChange={(e) =>
                        setMonthlyIncomeMan(Math.min(3000, Math.max(0, Number(e.target.value) || 0)))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                    />
                    <span className="text-xs text-slate-500 shrink-0">만 원</span>
                  </div>
                  <input
                    type="range"
                    aria-label="세후 월 소득 슬라이더"
                    min={0}
                    max={1000}
                    step={5}
                    value={Math.min(1000, monthlyIncomeMan)}
                    onChange={(e) => setMonthlyIncomeMan(Number(e.target.value))}
                    className="w-full accent-indigo-700 cursor-pointer"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[180, 250, 300, 400, 500].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setMonthlyIncomeMan(v)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      >
                        {v}만
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      인정 가구원 수 (본인 + 미성년 자녀 등 부양가족)
                    </h3>
                    <span className="text-xs font-bold text-teal-700 tabular-nums">
                      기본 생계비 {formatWon(result.baseLivingWon)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {MEDIAN_INCOME_2026.map((row) => (
                      <button
                        key={row.household}
                        type="button"
                        onClick={() => setHousehold(row.household)}
                        className={`py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                          household === row.household
                            ? 'bg-indigo-700 border-indigo-700 text-white shadow-xs'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {row.household}인가구
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    2026년 기준 중위소득 100%: {formatWon(result.medianRow.median100)} → 기본
                    최저생계비(60%): <strong>{formatWon(result.medianRow.living60)}</strong>
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      추가 생계비 입력 <span className="text-xs text-slate-400 font-normal">(선택, 법원 소명 필요)</span>
                    </h3>
                    <span className="text-xs font-semibold text-slate-600 tabular-nums">
                      +{formatWon(result.extraLivingWon)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label htmlFor="exHousing" className="block text-[11px] font-semibold text-slate-600 mb-1">
                        추가 주거비 (월세 등)
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="exHousing"
                          type="number"
                          min={0}
                          max={200}
                          step={5}
                          value={extraHousingMan}
                          onChange={(e) => setExtraHousingMan(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                        <span className="text-[11px] text-slate-500 shrink-0">만</span>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="exMedical" className="block text-[11px] font-semibold text-slate-600 mb-1">
                        추가 의료비
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="exMedical"
                          type="number"
                          min={0}
                          max={200}
                          step={5}
                          value={extraMedicalMan}
                          onChange={(e) => setExtraMedicalMan(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                        <span className="text-[11px] text-slate-500 shrink-0">만</span>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="exEdu" className="block text-[11px] font-semibold text-slate-600 mb-1">
                        추가 교육비 (자녀)
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="exEdu"
                          type="number"
                          min={0}
                          max={200}
                          step={5}
                          value={extraEduMan}
                          onChange={(e) => setExtraEduMan(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                        />
                        <span className="text-[11px] text-slate-500 shrink-0">만</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    ← 이전 단계
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    다음: 청산가치 · 면책률 →
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4 tab-fade-in">
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="rehabAsset" className="text-sm font-bold text-slate-900">
                      본인 명의 순재산 (청산가치 추정액)
                    </label>
                    <span className="text-sm font-bold text-slate-800 tabular-nums">
                      {formatKoreanMan(netAssetMan)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="rehabAsset"
                      type="number"
                      min={0}
                      max={150000}
                      step={100}
                      value={netAssetMan}
                      onChange={(e) => setNetAssetMan(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
                    />
                    <span className="text-xs text-slate-500 shrink-0">만 원</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    예: 부동산 순지분(시세−담보), 보증금(압류금지 범위 초과분), 차량 시세, 예금,
                    보험 해약환급금, 예상 퇴직금의 1/2 등을 합산합니다.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">변제 기간 선택</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRepaymentMonths(36)}
                      className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        repaymentMonths === 36
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-100'
                          : 'border-slate-200 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">36개월 (원칙 3년)</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        일반적인 회생법원 기본 변제기간
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepaymentMonths(60)}
                      className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        repaymentMonths === 60
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-100'
                          : 'border-slate-200 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">60개월 (최장 5년)</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        청산가치가 커서 3년 변제가 어려울 때 등 검토
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex justify-start">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    ← 이전 단계
                  </button>
                </div>
              </div>
            )}

            {/* 2026 Median Income Reference Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 text-xs font-bold text-slate-700">
                2026년 가구원 수별 기준 중위소득 및 60% 최저생계비 참고표
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left min-w-[360px]">
                  <thead className="bg-slate-50/60 text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-2">가구원 수</th>
                      <th className="px-4 py-2 text-right">중위소득 (100%)</th>
                      <th className="px-4 py-2 text-right text-indigo-800">기본 생계비 (60%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {MEDIAN_INCOME_2026.map((row) => {
                      const selected = row.household === household;
                      return (
                        <tr
                          key={row.household}
                          onClick={() => setHousehold(row.household)}
                          className={`cursor-pointer transition-colors ${
                            selected ? 'bg-indigo-50/80 font-bold text-indigo-900' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-2">{row.household}인가구</td>
                          <td className="px-4 py-2 text-right tabular-nums">
                            {formatWon(row.median100)}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-indigo-800">
                            {formatWon(row.living60)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right: Live Summary Panel */}
          <div className="lg:col-span-5 space-y-4">
            <div
              className={`rounded-2xl border-2 p-5 sm:p-6 space-y-4 ${
                result.eligibilityGrade === 'eligible'
                  ? 'border-indigo-200 bg-gradient-to-b from-indigo-50/80 to-white'
                  : result.eligibilityGrade === 'caution'
                    ? 'border-amber-200 bg-gradient-to-b from-amber-50/80 to-white'
                    : 'border-red-200 bg-gradient-to-b from-red-50/80 to-white'
              }`}
            >
              {/* Eligibility Status */}
              <div className="flex items-start gap-2.5">
                {result.eligibilityGrade === 'eligible' ? (
                  <CheckCircle2 className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                ) : result.eligibilityGrade === 'caution' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {result.eligibilityGrade === 'eligible'
                      ? '개인회생 신청 요건 충족 가능성 높음'
                      : result.eligibilityGrade === 'caution'
                        ? '일부 조건 추가 검토가 필요합니다'
                        : '요건 보완 또는 대안 절차 검토 필요'}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {repaymentMonths}개월({repaymentMonths / 12}년) 변제 계획 기준 실시간 추정
                  </p>
                </div>
              </div>

              {/* Blockers / Warnings */}
              {(result.blockers.length > 0 || result.warnings.length > 0 || result.liquidationTriggered) && (
                <div className="space-y-1.5 text-xs">
                  {result.blockers.map((msg, i) => (
                    <div
                      key={`b-${i}`}
                      className="rounded-lg bg-red-100/80 text-red-900 px-3 py-2 leading-snug"
                    >
                      • {msg}
                    </div>
                  ))}
                  {result.liquidationTriggered && (
                    <div className="rounded-lg bg-amber-100/80 text-amber-950 px-3 py-2 leading-snug">
                      • <strong>청산가치 보장의 원칙 적용:</strong> 순재산(
                      {formatKoreanMan(netAssetMan)})이 소득 기준 총 변제금(
                      {formatWon(result.totalByIncomeWon)})보다 커서 최소 순재산 이상 변제 기준으로
                      산정되었습니다.
                    </div>
                  )}
                  {result.warnings.map((msg, i) => (
                    <div
                      key={`w-${i}`}
                      className="rounded-lg bg-amber-100/80 text-amber-950 px-3 py-2 leading-snug"
                    >
                      • {msg}
                    </div>
                  ))}
                </div>
              )}

              {/* Primary KPIs */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500">예상 월 변제금</div>
                  <div className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {formatWon(result.estimatedMonthlyRepayWon)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                    가용소득: {formatWon(result.disposableWon)}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-emerald-200 p-3.5">
                  <div className="text-[11px] font-semibold text-emerald-700">예상 탕감(면책)률</div>
                  <div className="text-lg sm:text-xl font-bold text-emerald-700 mt-0.5 tabular-nums">
                    {result.exemptionPct.toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-emerald-600 mt-0.5 tabular-nums">
                    약 {formatWon(result.estimatedExemptionWon)} 면책
                  </div>
                </div>
              </div>

              {/* Exemption Bar */}
              <div>
                <div className="flex h-3 w-full rounded-full overflow-hidden bg-slate-100">
                  <div
                    className="bg-indigo-600 transition-all duration-300"
                    style={{ width: `${result.repayPct}%` }}
                  />
                  <div
                    className="bg-emerald-400 transition-all duration-300"
                    style={{ width: `${result.exemptionPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-indigo-600" />
                    변제 {result.repayPct.toFixed(1)}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    면책 {result.exemptionPct.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Detailed Breakdown */}
              <dl className="space-y-2 text-xs sm:text-sm border-t border-slate-200/80 pt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-600">무담보 원금</dt>
                  <dd className="font-semibold text-slate-800 tabular-nums">
                    {formatWon(result.unsecuredWon)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-600">세후 월 소득 − 인정 생계비</dt>
                  <dd className="font-semibold text-slate-800 tabular-nums">
                    {formatWon(result.disposableWon)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-600">
                    총 변제금 ({repaymentMonths}개월)
                  </dt>
                  <dd className="font-bold text-indigo-800 tabular-nums">
                    {formatWon(result.estimatedTotalRepayWon)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-emerald-700 font-medium">예상 면책(탕감) 금액</dt>
                  <dd className="font-bold text-emerald-700 tabular-nums">
                    {formatWon(result.estimatedExemptionWon)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  개인회생 진단 결과 복사
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onCopyPhone('132')}
                    className="px-3 py-2 rounded-lg bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-50 text-xs font-semibold cursor-pointer"
                  >
                    법률구조공단 132
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopyPhone('1600-5500')}
                    className="px-3 py-2 rounded-lg bg-white border border-blue-200 text-blue-800 hover:bg-blue-50 text-xs font-semibold cursor-pointer"
                  >
                    신복위 1600-5500
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Legal Notice */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            본 진단은 <strong>2026년 보건복지부 고시 기준 중위소득 60%</strong>를 바탕으로 한
            참고용 모의 계산입니다. 실제 변제기간(36~60개월), 부양가족·추가 생계비 인정 범위,
            청산가치 산정, 별제권(담보채무) 처리 및 면책 여부는 관할 회생법원의 최종 심사에 따라
            달라집니다.
          </span>
        </div>
      </div>
    </section>
  );
}
