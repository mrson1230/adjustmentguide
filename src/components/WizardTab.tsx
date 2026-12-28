import { Copy, Info, MessageCircle, Scale, Share2, Sparkles } from 'lucide-react';
import {
  NSF_ASSET_LABELS,
  NSF_COLLATERAL_LABELS,
  NSF_LIMIT_LABELS,
  NSF_RISK_REASON_LABELS,
  evaluateNsfTrack,
  type BusinessOption,
  type DebtTypeOption,
  type DelinquencyOption,
  type NsfAssetOption,
  type NsfCollateralOption,
  type NsfDetailState,
  type NsfLimitOption,
  type NsfRiskReasonOption,
  type TimelineOrg,
  type WizardState,
} from '../data/guideData';

interface WizardTabProps {
  wizardState: WizardState;
  nsfDetail: NsfDetailState;
  onChange: (next: WizardState) => void;
  onChangeNsfDetail: (next: NsfDetailState) => void;
  onReset: () => void;
  onCopyPhone: (phone: string) => void;
  onCopyText: (text: string, successMsg?: string) => void;
  onShowToast: (message: string) => void;
  onGoTimeline: (org: TimelineOrg) => void;
  onGoRehab: () => void;
}

export function WizardTab({
  wizardState,
  nsfDetail,
  onChange,
  onChangeNsfDetail,
  onReset,
  onCopyPhone,
  onCopyText,
  onShowToast,
  onGoTimeline,
  onGoRehab,
}: WizardTabProps) {
  const { business, delinquency, debtType } = wizardState;
  const answeredCount = [business, delinquency, debtType].filter(Boolean).length;

  const getOptionClass = (selected: boolean, hoverClass: string, activeClass: string) =>
    `text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
      selected ? activeClass : `border-slate-200 bg-white ${hoverClass}`
    }`;

  const showNsfDetailSection = business === 'eligible_biz' && debtType !== 'non_affiliated';
  const nsfEval = evaluateNsfTrack(wizardState, nsfDetail);

  const renderResult = () => {
    if (answeredCount < 3) {
      return (
        <div className="mt-7 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 sm:p-6 text-center">
          <p className="text-sm font-medium text-slate-600">
            위 3가지 기본 질문을 선택하면 맞춤형 경로 안내가 이곳에 표시됩니다.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            진행 상태:{' '}
            <span className="font-semibold text-slate-600">{answeredCount} / 3 선택됨</span>
          </p>
        </div>
      );
    }

    let badge = '';
    let title = '';
    let subtitle = '';
    let details: { bold?: string; text?: string; bold2?: string; text2?: string }[] = [];
    let altNote = '';
    let colorTheme: 'blue' | 'teal' | 'indigo' | 'amber' = 'blue';
    let phone = '1600-5500';
    let orgLabel = '신용회복위원회';
    let goTimelineOrg: TimelineOrg = business === 'eligible_biz' ? 'nsf' : 'ccrs';
    let suggestRehab = false;

    if (debtType === 'non_affiliated') {
      colorTheme = 'amber';
      badge = '법원 절차 포함 검토 권장';
      title = '개인회생(법원 절차) 또는 혼합 검토';
      subtitle =
        '비협약 대부업, 개인 사채, 세금 등 협약 외 채무 비중이 높다면 신복위·새출발기금만으로 한 번에 정리하기 어려울 수 있습니다.';
      details = [
        {
          bold: '신용회복위원회·새출발기금:',
          text: ' 협약에 가입된 금융회사 채무 위주로 조정됩니다.',
        },
        {
          bold: '개인회생(법원):',
          text: ' 채권자 동의 없이 변제계획을 인가받을 수 있으며 개인 사채·비협약 대부업 채무도 포함 가능합니다(세금 등 면책제외 채권 확인 필요).',
        },
      ];
      altNote =
        '협약 금융권 채무가 대부분이라면 아래 기관(1600-5500 / 1660-1378)에서 먼저 조정 가능 범위를 확인해 보세요.';
      phone = '1600-5500';
      orgLabel = '신용회복위원회 (개인회생 연계 상담 포함)';
      suggestRehab = true;
    } else if (business === 'eligible_biz' && nsfEval) {
      colorTheme = nsfEval.tone;
      badge = nsfEval.badge;
      title = nsfEval.title;
      subtitle = nsfEval.subtitle;
      details = nsfEval.details;
      altNote = nsfEval.altNote;
      phone = nsfEval.phone;
      orgLabel = nsfEval.orgLabel;
      goTimelineOrg = nsfEval.goTimelineOrg;
      suggestRehab = nsfEval.suggestRehab;
    } else {
      colorTheme = 'blue';
      if (delinquency === 'd30') {
        badge = '신용회복위원회 · 연체 초기 단계';
        title = '신속채무조정 (연체전채무조정)';
        subtitle =
          '연체 30일 이하(정상이행자·연체우려자 포함)라면 신용점수 하락을 최소화하면서 상환 부담을 줄이는 신속채무조정을 살펴보세요.';
        details = [
          {
            bold: '주요 지원:',
            text: ' 연체이자 감면, 이자율 30~50% 인하, 최장 120개월 분할상환, 상환유예(최장 3년, 6개월 단위).',
          },
          {
            bold: '취약계층 특례:',
            text: ' 기초수급자·중증장애인·70세 이상 고령층은 최대 원금 15% 범위 내 감면 가능.',
          },
          {
            bold: '추심 중단:',
            text: ' 신청 다음 날부터 추심이 중단됩니다.',
          },
        ];
        altNote =
          '정상 상환 중이라면 실업·휴직·질병·신용평점 하위 등 연체우려 요건 충족 여부를 상담 시 확인하게 됩니다.';
      } else if (delinquency === 'd89') {
        badge = '신용회복위원회 · 단기 연체 단계';
        title = '사전채무조정 (프리워크아웃)';
        subtitle =
          '연체 31일~89일 구간이라면 장기연체(90일)로 넘어가기 전에 이자율과 상환기간을 조정하는 사전채무조정이 적합합니다.';
        details = [
          {
            bold: '주요 지원:',
            text: ' 연체이자 감면, 이자율 30~70% 인하, 최장 120개월 분할상환, 상환유예(최장 3년, 6개월 단위).',
          },
          {
            bold: '취약계층 특례:',
            text: ' 기초수급자·중증장애인·70세 이상 고령층은 최대 원금 30% 범위 내 감면 가능.',
          },
          {
            bold: '추심 중단:',
            text: ' 신청 다음 날부터 본인과 보증인에 대한 추심이 중단됩니다.',
          },
        ];
        altNote =
          '원금 감면이 꼭 필요한 상황이라면 개인회생(법원) 조건도 함께 비교해 보세요.';
      } else {
        badge = '신용회복위원회 · 장기 연체 단계';
        title = '개인워크아웃 (채무조정)';
        subtitle =
          '연체 90일(3개월) 이상이라면 협약 금융권 채무를 장기 분할상환하고 원금·이자 감면을 심사받는 개인워크아웃이 대표적입니다.';
        details = [
          {
            bold: '주요 지원:',
            text: ' 이자·연체이자 감면, 장기 분할상환, 채무과중도·상각 여부에 따른 원금 감면 심사.',
          },
          {
            bold: '장점:',
            text: ' 법원 절차보다 간편하며 신청 다음 날부터 추심이 중단됩니다.',
          },
          {
            bold: '유의:',
            text: ' 협약 채권자의 동의가 필요하며, 부동의 시 다른 조정 경로를 검토하게 됩니다.',
          },
        ];
        altNote =
          '채무 규모가 크고 소득 대비 변제 부담이 너무 높다면 개인회생(법원 절차)도 함께 검토해 보세요.';
      }
      phone = '1600-5500';
      orgLabel = '신용회복위원회 대표번호';
    }

    const palette = {
      teal: {
        box: 'border-teal-200 bg-teal-50/70',
        badge: 'bg-teal-100 text-teal-800',
        btn: 'bg-teal-700 hover:bg-teal-800',
      },
      indigo: {
        box: 'border-indigo-200 bg-indigo-50/70',
        badge: 'bg-indigo-100 text-indigo-800',
        btn: 'bg-indigo-700 hover:bg-indigo-800',
      },
      blue: {
        box: 'border-blue-200 bg-blue-50/70',
        badge: 'bg-blue-100 text-blue-800',
        btn: 'bg-blue-700 hover:bg-blue-800',
      },
      amber: {
        box: 'border-amber-200 bg-amber-50/70',
        badge: 'bg-amber-100 text-amber-800',
        btn: 'bg-slate-800 hover:bg-slate-900',
      },
    }[colorTheme];

    const businessLabels: Record<BusinessOption, string> = {
      individual: '개인 · 직장인',
      eligible_biz: '2020.4 ~ 2025.6 사업 영위',
      other_biz: '기타 사업자',
    };
    const delinquencyLabels: Record<DelinquencyOption, string> = {
      d30: '연체 없음 ~ 30일 이하',
      d89: '31일 ~ 89일',
      d90: '90일(3개월) 이상',
    };
    const debtTypeLabels: Record<DebtTypeOption, string> = {
      affiliated: '협약 금융권 채무 중심',
      non_affiliated: '비협약 대부업 · 개인 사채 · 세금 다수',
    };

    const nsfDetailLines = nsfEval
      ? [
          `• 새출발기금 유형 판별: ${nsfEval.trackLabel} (${nsfEval.agencySummary})`,
          `• 담보·무담보 구성: ${
            nsfDetail.collateral ? NSF_COLLATERAL_LABELS[nsfDetail.collateral] : '미선택'
          }`,
          ...(delinquency === 'd90'
            ? [
                `• 재산·취약계층 구분: ${
                  nsfDetail.assetLevel ? NSF_ASSET_LABELS[nsfDetail.assetLevel] : '미선택'
                }`,
              ]
            : [
                `• 부실우려 사유: ${
                  delinquency === 'd89' && !nsfDetail.riskReason
                    ? '31~89일 연체 (자동 충족)'
                    : nsfDetail.riskReason
                      ? NSF_RISK_REASON_LABELS[nsfDetail.riskReason]
                      : '미선택'
                }`,
              ]),
          `• 한도·업종 점검: ${
            nsfDetail.limitStatus ? NSF_LIMIT_LABELS[nsfDetail.limitStatus] : '미선택'
          }`,
          `• 감면·조정 범위: ${nsfEval.reductionSummary}`,
          `• 예상 소요 기간: ${nsfEval.durationSummary}`,
        ]
      : [];

    const summaryLines = [
      '[채무조정 한눈에 가이드 — 내 상황 체크 결과]',
      '',
      `• 사업자/기간: ${business ? businessLabels[business] : '-'}`,
      `• 연체 기간: ${delinquency ? delinquencyLabels[delinquency] : '-'}`,
      `• 채무 유형: ${debtType ? debtTypeLabels[debtType] : '-'}`,
      ...nsfDetailLines,
      '',
      `▶ 추천 경로: ${title} (${badge})`,
      subtitle,
      '',
      ...details.map((d) => `- ${d.bold ?? ''}${d.text ?? ''}${d.bold2 ?? ''}${d.text2 ?? ''}`),
      '',
      `📞 공식 확인처: ${orgLabel} ${phone}`,
      '※ 참고용 일반 안내이며, 최종 자격은 공식 기관 심사 결과에 따라 달라집니다.',
    ];
    const summaryText = summaryLines.join('\n');

    const handleCopySummary = () => {
      onCopyText(summaryText, '체크 결과 요약이 클립보드에 복사되었습니다.');
    };

    const handleKakaoShare = async () => {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: `채무조정 체크 결과 — ${title}`,
            text: summaryText,
          });
          onShowToast('공유 창이 열렸습니다. 카카오톡을 선택해 전달해 보세요.');
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
          // Fall through to clipboard copy when Web Share is blocked (e.g. iframe / PC browser)
        }
      }
      onCopyText(summaryText, '요약 내용을 복사했습니다. 카카오톡 채팅방에 붙여넣어 공유하세요.');
    };

    return (
      <div className={`mt-7 rounded-2xl border-2 p-5 sm:p-6 text-left ${palette.box}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${palette.badge}`}
          >
            {badge}
          </span>
          {nsfEval && !nsfEval.isDetailComplete && (
            <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/90 text-slate-600 border border-slate-200">
              세부 문항 {nsfEval.answeredDetailCount}/3 완료 — 추가 선택 시 더 정확해집니다
            </span>
          )}
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2.5">{title}</h3>
        <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">{subtitle}</p>

        {/* Granular Purchase vs Mediation Summary Grid */}
        {nsfEval && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white/85 border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">판별 유형 · 기관</div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                {nsfEval.trackLabel}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">{nsfEval.agencySummary}</div>
            </div>
            <div className="rounded-xl bg-white/85 border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">원금 감면 · 조정 범위</div>
              <div className="text-xs font-bold text-slate-900 mt-0.5 leading-snug">
                {nsfEval.reductionSummary}
              </div>
            </div>
            <div className="rounded-xl bg-white/85 border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">예상 소요 기간</div>
              <div className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                {nsfEval.durationSummary}
              </div>
            </div>
          </div>
        )}

        <ul className="mt-4 list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
          {details.map((d, idx) => (
            <li key={idx}>
              {d.bold && <strong>{d.bold}</strong>}
              {d.text}
              {d.bold2 && <strong>{d.bold2}</strong>}
              {d.text2}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-slate-600 bg-white/80 rounded-xl p-3 border border-slate-200/70">
          {altNote}
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onCopyPhone(phone)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer ${palette.btn}`}
          >
            {orgLabel} 복사 ({phone})
          </button>
          <button
            type="button"
            onClick={() => onGoTimeline(goTimelineOrg)}
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            진행 절차 바로 보기
          </button>
          {suggestRehab && (
            <button
              type="button"
              onClick={onGoRehab}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              <Scale className="w-4 h-4" aria-hidden="true" />
              개인회생 진단 바로가기
            </button>
          )}
        </div>

        {/* Share Result Bar */}
        <div className="mt-5 pt-4 border-t border-slate-200/80">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2.5">
            <Share2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>결과 요약 공유하기</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleKakaoShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#FEE500] hover:bg-[#f5dc00] text-[#191919] border border-[#ebd200] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              카카오톡으로 공유
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
              클립보드 요약 복사
            </button>
          </div>
          <p className="mt-2.5 text-[11px] sm:text-xs text-slate-600 leading-relaxed">
            모바일에서는 공유 창에서 <strong>카카오톡</strong>을 바로 선택할 수 있으며, PC나 공유
            창이 지원되지 않는 환경에서는 요약 문구가 클립보드에 자동 복사됩니다. ‘나와의 채팅’이나
            상담 전 메모로 붙여넣어 보관해 보세요. (민감한 개인정보나 실제 채무 금액은 포함되지
            않습니다.)
          </p>
        </div>
      </div>
    );
  };

  const setBusiness = (val: BusinessOption) => onChange({ ...wizardState, business: val });
  const setDelinquency = (val: DelinquencyOption) => {
    onChange({ ...wizardState, delinquency: val });
    // Reset riskReason='none_risk' when switching to d89 where 31-89d overdue already qualifies
    if (val === 'd89' && nsfDetail.riskReason === 'none_risk') {
      onChangeNsfDetail({ ...nsfDetail, riskReason: 'overdue_10_89' });
    }
  };
  const setDebtType = (val: DebtTypeOption) => onChange({ ...wizardState, debtType: val });

  const setCollateral = (val: NsfCollateralOption) =>
    onChangeNsfDetail({ ...nsfDetail, collateral: val });
  const setRiskReason = (val: NsfRiskReasonOption) =>
    onChangeNsfDetail({ ...nsfDetail, riskReason: val });
  const setAssetLevel = (val: NsfAssetOption) =>
    onChangeNsfDetail({ ...nsfDetail, assetLevel: val });
  const setLimitStatus = (val: NsfLimitOption) =>
    onChangeNsfDetail({ ...nsfDetail, limitStatus: val });

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              내 상황에 맞는 제도 간단 체크
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              기본 3가지 항목을 선택하고, 새출발기금 대상이면 매입형·중개형 세부 문항까지 바로
              판별해 드립니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            선택 초기화
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Question 1 */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                1
              </span>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                사업자 여부 및 사업 영위 기간은 어떻게 되시나요?
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setBusiness('individual')}
                className={getOptionClass(
                  business === 'individual',
                  'hover:border-blue-300',
                  'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">개인 · 직장인</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  사업자 등록 이력이 없거나 일반 가계·급여소득 채무 중심
                </p>
              </button>
              <button
                type="button"
                onClick={() => setBusiness('eligible_biz')}
                className={getOptionClass(
                  business === 'eligible_biz',
                  'hover:border-teal-300',
                  'border-teal-600 bg-teal-50/70 ring-2 ring-teal-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">2020.4 ~ 2025.6 사업 영위</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  개인사업자·법인 소상공인 (휴·폐업자, 프리랜서·특고 포함 / 폐업 법인 제외)
                </p>
              </button>
              <button
                type="button"
                onClick={() => setBusiness('other_biz')}
                className={getOptionClass(
                  business === 'other_biz',
                  'hover:border-blue-300',
                  'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">기타 사업자</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  2025년 7월 이후 창업, 폐업 법인, 또는 융자제외 업종(임대·전문직 등)
                </p>
              </button>
            </div>
          </div>

          {/* Question 2 */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                2
              </span>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                현재 가장 긴 연체 기간은 얼마나 되셨나요?
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setDelinquency('d30')}
                className={getOptionClass(
                  delinquency === 'd30',
                  'hover:border-blue-300',
                  'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">연체 없음 ~ 30일 이하</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  정상 상환 중이지만 곧 연체가 우려되거나 단기 연체 상태
                </p>
              </button>
              <button
                type="button"
                onClick={() => setDelinquency('d89')}
                className={getOptionClass(
                  delinquency === 'd89',
                  'hover:border-blue-300',
                  'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">31일 ~ 89일</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  1개월 이상 경과, 아직 3개월(90일) 장기연체 전 단계
                </p>
              </button>
              <button
                type="button"
                onClick={() => setDelinquency('d90')}
                className={getOptionClass(
                  delinquency === 'd90',
                  'hover:border-teal-300',
                  business === 'eligible_biz'
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-100'
                    : 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">90일(3개월) 이상</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  1개 이상의 대출에서 3개월 이상 장기연체가 발생한 상태
                </p>
              </button>
            </div>
          </div>

          {/* Question 3 */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                3
              </span>
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                조정하려는 채무는 어떤 유형이 중심인가요?
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDebtType('affiliated')}
                className={getOptionClass(
                  debtType === 'affiliated',
                  'hover:border-blue-300',
                  'border-blue-600 bg-blue-50/70 ring-2 ring-blue-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">협약 금융권 채무 중심</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  은행, 카드사, 저축은행, 캐피탈, 보험사, 보증기관 등 제도권 금융회사 대출
                </p>
              </button>
              <button
                type="button"
                onClick={() => setDebtType('non_affiliated')}
                className={getOptionClass(
                  debtType === 'non_affiliated',
                  'hover:border-amber-300',
                  'border-amber-500 bg-amber-50/70 ring-2 ring-amber-100',
                )}
              >
                <div className="font-semibold text-sm text-slate-900">
                  비협약 대부업 · 개인 사채 · 세금 다수
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  금융권 협약 외 채무나 체납 세금, 개인 간 채무 비중이 큰 경우
                </p>
              </button>
            </div>
          </div>
          {/* Granular New Start Fund Purchase vs Mediation Questions (Q4 ~ Q6) */}
          {showNsfDetailSection && (
            <div className="rounded-2xl border-2 border-teal-200/90 bg-teal-50/40 p-4 sm:p-5 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-teal-200/70">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    새출발기금 매입형 · 중개형 세분화 자가진단
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    연체 기간 외에도 담보 여부, 재산·취약계층·부실우려 사유, 총 채무 한도에 따라{' '}
                    <strong>캠코 매입형</strong>과 <strong>신복위 중개형</strong>이 달라집니다.
                  </p>
                </div>
                {nsfEval && (
                  <span className="self-start sm:self-auto shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-200/80">
                    세부 체크 {nsfEval.answeredDetailCount} / 3
                  </span>
                )}
              </div>

              {/* Q4: Collateral vs Unsecured */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-bold">
                    4
                  </span>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                    조정하려는 대출에 부동산 등 담보대출이 포함되어 있나요?
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setCollateral('unsecured_only')}
                    className={getOptionClass(
                      nsfDetail.collateral === 'unsecured_only',
                      'hover:border-teal-300',
                      'border-teal-600 bg-teal-50 ring-2 ring-teal-100',
                    )}
                  >
                    <div className="font-semibold text-sm text-slate-900">신용 · 보증부 채무만</div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      무담보 대출 중심. 90일 이상 연체 시 캠코 <strong>매입형</strong> 단독 진행
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollateral('mixed')}
                    className={getOptionClass(
                      nsfDetail.collateral === 'mixed',
                      'hover:border-teal-300',
                      'border-teal-600 bg-teal-50 ring-2 ring-teal-100',
                    )}
                  >
                    <div className="font-semibold text-sm text-slate-900">
                      신용·보증 + 담보 혼합
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      부실차주 시 무담보는 매입형, 담보는 <strong>중개형</strong>으로 나뉘어 진행
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollateral('collateral_only')}
                    className={getOptionClass(
                      nsfDetail.collateral === 'collateral_only',
                      'hover:border-indigo-300',
                      'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-100',
                    )}
                  >
                    <div className="font-semibold text-sm text-slate-900">담보대출 중심</div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      90일 이상 연체여도 담보대출은 신복위 <strong>중개형</strong> 처리 (원금 감면
                      없음)
                    </p>
                  </button>
                </div>
              </div>

              {/* Q5: Contextual based on Q2 delinquency */}
              {!delinquency ? (
                <div className="rounded-xl border border-dashed border-teal-300 bg-white/70 p-4 text-xs sm:text-sm text-slate-600">
                  위 <strong>2번(가장 긴 연체 기간)</strong>을 먼저 선택하시면 연체 구간에 맞는
                  세부 판별 문항(재산·취약계층 또는 부실우려 사유)이 이곳에 표시됩니다.
                </div>
              ) : delinquency === 'd90' ? (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-bold">
                      5
                    </span>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      보유 재산 규모와 취약계층 해당 여부는 어떠신가요? (매입형 감면 폭 판별)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setAssetLevel('normal_asset')}
                      className={getOptionClass(
                        nsfDetail.assetLevel === 'normal_asset',
                        'hover:border-teal-300',
                        'border-teal-600 bg-teal-50 ring-2 ring-teal-100',
                      )}
                    >
                      <div className="font-semibold text-sm text-slate-900">일반 (재산 &lt; 채무)</div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        순부채 기준으로 <strong>60~80%</strong> 원금 감면 심사 대상
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssetLevel('vulnerable')}
                      className={getOptionClass(
                        nsfDetail.assetLevel === 'vulnerable',
                        'hover:border-teal-300',
                        'border-teal-600 bg-teal-50 ring-2 ring-teal-100',
                      )}
                    >
                      <div className="font-semibold text-sm text-slate-900">
                        취약계층 우대 해당
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        기초수급자·중증장애인·70세 이상 등 (순부채 최대 <strong>90%</strong> 감면)
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssetLevel('high_asset')}
                      className={getOptionClass(
                        nsfDetail.assetLevel === 'high_asset',
                        'hover:border-amber-300',
                        'border-amber-500 bg-amber-50 ring-2 ring-amber-100',
                      )}
                    >
                      <div className="font-semibold text-sm text-slate-900">
                        재산이 채무와 비슷·초과
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        매입형이라도 순부채가 적어 원금 감면폭이 낮거나 없을 수 있음
                      </p>
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold">
                      5
                    </span>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      부실우려차주(중개형) 인정 사유에 해당하시나요?
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRiskReason('overdue_10_89')}
                      className={getOptionClass(
                        nsfDetail.riskReason === 'overdue_10_89' ||
                          (delinquency === 'd89' && !nsfDetail.riskReason),
                        'hover:border-indigo-300',
                        'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-100',
                      )}
                    >
                      <div className="font-semibold text-sm text-slate-900">
                        {delinquency === 'd89'
                          ? '31일 ~ 89일 연체 중 (요건 기본 충족)'
                          : '10일 ~ 30일 단기 연체 중'}
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        연체일수 10일~89일 이하 구간은 부실우려차주 연체 요건 충족
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRiskReason('closed_or_suspended')}
                      className={getOptionClass(
                        nsfDetail.riskReason === 'closed_or_suspended',
                        'hover:border-indigo-300',
                        'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-100',
                      )}
                    >
                      <div className="font-semibold text-sm text-slate-900">
                        폐업 또는 6개월 이상 장기휴업
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        연체 10일 미만(정상 상환)이어도 중개형 신청 요건 인정 가능
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRiskReason('credit_or_tax_risk')}
                      className={getOptionClass(
                        nsfDetail.riskReason === 'credit_or_tax_risk',
                        'hover:border-indigo-300',
                        'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-100',
                      )}
                    >
                      <div className="font-semibold text-sm text-slate-900">
                        세금 체납 · 만기연장 거절 · 신용하위 10%
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        국세·지방세 체납 등 신용정보관리대상, 금융사 만기연장 거절 등 해당
                      </p>
                    </button>
                    {delinquency !== 'd89' && (
                      <button
                        type="button"
                        onClick={() => setRiskReason('none_risk')}
                        className={getOptionClass(
                          nsfDetail.riskReason === 'none_risk',
                          'hover:border-blue-300',
                          'border-blue-600 bg-blue-50 ring-2 ring-blue-100',
                        )}
                      >
                        <div className="font-semibold text-sm text-slate-900">
                          위 사유 해당 없음 (정상 · 10일 미만)
                        </div>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          새출발기금 중개형 미해당 가능성 높음 → 신복위 신속채무조정 비교
                        </p>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Q6: Debt limit & excluded sectors / recent 6m debt */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-bold">
                    6
                  </span>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                    총 채무 한도 및 제외 업종 · 최근 신규채무 해당 여부
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setLimitStatus('within_limit')}
                    className={getOptionClass(
                      nsfDetail.limitStatus === 'within_limit',
                      'hover:border-teal-300',
                      'border-teal-600 bg-teal-50 ring-2 ring-teal-100',
                    )}
                  >
                    <div className="font-semibold text-sm text-slate-900">한도 이하 · 일반 업종</div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      무담보 5억·담보 10억(총 15억) 이하, 제외 업종·최근 6개월 제한 해당 없음
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLimitStatus('over_limit')}
                    className={getOptionClass(
                      nsfDetail.limitStatus === 'over_limit',
                      'hover:border-amber-300',
                      'border-amber-500 bg-amber-50 ring-2 ring-amber-100',
                    )}
                  >
                    <div className="font-semibold text-sm text-slate-900">총 채무 한도 초과</div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      무담보 5억 초과, 담보 10억 초과, 또는 합산 15억 초과 (개인회생 검토)
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLimitStatus('excluded_biz_or_recent')}
                    className={getOptionClass(
                      nsfDetail.limitStatus === 'excluded_biz_or_recent',
                      'hover:border-amber-300',
                      'border-amber-500 bg-amber-50 ring-2 ring-amber-100',
                    )}
                  >
                    <div className="font-semibold text-sm text-slate-900">
                      제외 업종 · 신규채무 다수
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      임대업·전문직 등 제외 업종이거나 최근 6개월 내 신규·대환·갱신 비중이 큼
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {renderResult()}

        {/* Mandatory Reference Notice */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            이 진단 결과는 이해를 돕기 위한 <strong>참고용 안내</strong>입니다. 실제 채무 한도(총
            15억 원 등), 최근 6개월 신규 대출 비중, 재산·소득 및 제외 업종 여부 등{' '}
            <strong>최종 자격은 공식 기관 심사 결과</strong>에 따라 달라집니다.
          </span>
        </div>
      </div>
    </section>
  );
}
