export type TabId =
  | 'wizard'
  | 'ai'
  | 'compare'
  | 'rehab'
  | 'timeline'
  | 'calculator'
  | 'faq'
  | 'reviews'
  | 'checklist';

export interface MedianIncomeRow {
  household: number;
  median100: number;
  living60: number;
}

/** 2026년 보건복지부 고시 기준 중위소득 및 개인회생 기본 최저생계비(60%) */
export const MEDIAN_INCOME_2026: MedianIncomeRow[] = [
  { household: 1, median100: 2564238, living60: 1538543 },
  { household: 2, median100: 4199292, living60: 2519575 },
  { household: 3, median100: 5359036, living60: 3215422 },
  { household: 4, median100: 6494738, living60: 3896843 },
  { household: 5, median100: 7556719, living60: 4534031 },
  { household: 6, median100: 8555952, living60: 5133571 },
];

export type FontScale = 'normal' | 'large';

export type DebtItemType = 'credit' | 'business' | 'collateral' | 'non_affiliated';

export interface DebtItem {
  id: string;
  creditor: string;
  debtType: DebtItemType;
  principalMan: number;
  annualRate: number;
  overdueDays: number;
}

export const DEBT_TYPE_META: Record<DebtItemType, { label: string; badgeClass: string }> = {
  credit: { label: '신용·가계', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/70' },
  business: { label: '사업자·보증', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/70' },
  collateral: { label: '담보대출', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200/70' },
  non_affiliated: {
    label: '비협약·개인',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
  },
};

export interface SharedReviewItem {
  id: string;
  ownerId: string;
  category: Exclude<ReviewCategory, 'all'>;
  authorLabel: string;
  title: string;
  content: string;
  tip: string;
  dateLabel: string;
}

export interface CalculatorSnapshot {
  principalMan: number;
  reductionRate: number;
  months: number;
  annualRate: number;
  method: 'equal_payment' | 'equal_principal';
  firstMonthlyWon: number;
  totalPaymentWon: number;
}

export type BusinessOption = 'individual' | 'eligible_biz' | 'other_biz';
export type DelinquencyOption = 'd30' | 'd89' | 'd90';
export type DebtTypeOption = 'affiliated' | 'non_affiliated';

export interface WizardState {
  business: BusinessOption | null;
  delinquency: DelinquencyOption | null;
  debtType: DebtTypeOption | null;
}

export type NsfCollateralOption = 'unsecured_only' | 'mixed' | 'collateral_only';
export type NsfRiskReasonOption =
  | 'overdue_10_89'
  | 'closed_or_suspended'
  | 'credit_or_tax_risk'
  | 'none_risk';
export type NsfAssetOption = 'normal_asset' | 'vulnerable' | 'high_asset';
export type NsfLimitOption = 'within_limit' | 'over_limit' | 'excluded_biz_or_recent';

export interface NsfDetailState {
  collateral: NsfCollateralOption | null;
  riskReason: NsfRiskReasonOption | null;
  assetLevel: NsfAssetOption | null;
  limitStatus: NsfLimitOption | null;
}

export const EMPTY_NSF_DETAIL: NsfDetailState = {
  collateral: null,
  riskReason: null,
  assetLevel: null,
  limitStatus: null,
};

export const NSF_COLLATERAL_LABELS: Record<NsfCollateralOption, string> = {
  unsecured_only: '신용·보증부 채무만 보유',
  mixed: '신용·보증 + 담보대출 혼합',
  collateral_only: '부동산 등 담보대출 중심',
};

export const NSF_RISK_REASON_LABELS: Record<NsfRiskReasonOption, string> = {
  overdue_10_89: '단기 연체 (10~89일)',
  closed_or_suspended: '폐업 또는 6개월 이상 장기휴업',
  credit_or_tax_risk: '세금 체납 · 만기연장 거절 · 신용하위 10%',
  none_risk: '해당 사유 없음 (정상 · 10일 미만)',
};

export const NSF_ASSET_LABELS: Record<NsfAssetOption, string> = {
  normal_asset: '일반 (재산 < 채무, 순부채 발생)',
  vulnerable: '취약계층 (기초수급·중증장애·70세 이상 등)',
  high_asset: '보유 재산이 채무와 비슷하거나 많음',
};

export const NSF_LIMIT_LABELS: Record<NsfLimitOption, string> = {
  within_limit: '무담보 5억·담보 10억(총 15억) 이하 · 일반 업종',
  over_limit: '채무 한도 초과 (무담보 5억·담보 10억·총 15억 초과)',
  excluded_biz_or_recent: '제외 업종 또는 최근 6개월 신규·대환·갱신 다수',
};

export type NsfTrackCode =
  | 'purchase'
  | 'hybrid'
  | 'mediation_collateral'
  | 'mediation'
  | 'ccrs_fast'
  | 'over_limit'
  | 'caution_excluded';

export interface NsfEvaluation {
  track: NsfTrackCode;
  trackLabel: string;
  agencySummary: string;
  badge: string;
  title: string;
  subtitle: string;
  reductionSummary: string;
  durationSummary: string;
  tone: 'teal' | 'indigo' | 'blue' | 'amber';
  details: { bold?: string; text?: string; bold2?: string; text2?: string }[];
  altNote: string;
  phone: string;
  orgLabel: string;
  goTimelineOrg: TimelineOrg;
  suggestRehab: boolean;
  answeredDetailCount: number;
  isDetailComplete: boolean;
}

export function evaluateNsfTrack(
  wizardState: WizardState,
  nsfDetail: NsfDetailState,
): NsfEvaluation | null {
  if (wizardState.business !== 'eligible_biz' || wizardState.debtType !== 'affiliated') {
    return null;
  }
  const { delinquency } = wizardState;
  if (!delinquency) return null;

  const isD90 = delinquency === 'd90';
  const step5Answered = isD90
    ? Boolean(nsfDetail.assetLevel)
    : Boolean(nsfDetail.riskReason || delinquency === 'd89');
  const answeredDetailCount =
    (nsfDetail.collateral ? 1 : 0) + (step5Answered ? 1 : 0) + (nsfDetail.limitStatus ? 1 : 0);
  const isDetailComplete = answeredDetailCount === 3;

  // 1) Limit exceeded takes precedence over track assignment
  if (nsfDetail.limitStatus === 'over_limit') {
    return {
      track: 'over_limit',
      trackLabel: '한도 초과 · 타 제도 검토',
      agencySummary: '법원(개인회생) · 신복위 상담 권장',
      badge: '새출발기금 한도 초과 주의',
      title: '한도 초과 — 개인회생 또는 신복위 비교 권장',
      subtitle:
        '새출발기금은 무담보 5억 원 이하·담보 10억 원 이하(총 15억 원 이하) 채무까지만 지원됩니다. 한도를 초과하면 법원 개인회생(무담보 10억·담보 15억 이하)이 현실적 대안이 될 수 있습니다.',
      reductionSummary: '개인회생 시 가용소득·청산가치 기준 별도 산정',
      durationSummary: '기관별 심사 기간 상이',
      tone: 'amber',
      details: [
        {
          bold: '새출발기금 기준:',
          text: ' 무담보 5억 원 + 담보 10억 원(총 15억 원) 초과 시 신청이 제한될 수 있습니다.',
        },
        {
          bold: '개인회생(법원):',
          text: ' 무담보 10억 원·담보 15억 원 이하까지 신청 가능하며 채권자 동의가 필요 없습니다.',
        },
        {
          bold: '신용회복위원회:',
          text: ' 총 채무 15억 원 이하(담보 10억·무담보 5억 이하) 기준이므로 한도 초과 시 법원 절차 상담이 우선입니다.',
        },
      ],
      altNote:
        '담보대출과 무담보대출의 정확한 잔액 기준을 확인한 뒤, ‘개인회생 진단’ 탭이나 법률구조공단(132)에서 함께 검토해 보세요.',
      phone: '132',
      orgLabel: '대한법률구조공단 (개인회생 무료상담)',
      goTimelineOrg: 'nsf',
      suggestRehab: true,
      answeredDetailCount,
      isDetailComplete,
    };
  }

  // 2) Excluded business or large recent 6-month debt/refinance
  if (nsfDetail.limitStatus === 'excluded_biz_or_recent') {
    return {
      track: 'caution_excluded',
      trackLabel: '제외 요건 사전 확인 필요',
      agencySummary: '새출발기금(1660-1378) · 신복위(1600-5500)',
      badge: '업종 · 신규채무 제한 점검 권장',
      title: '제외 업종 · 6개월 신규채무 제한 여부 확인 필요',
      subtitle:
        '부동산 임대·매매업, 전문직 등 융자제외 업종은 신청 자체가 어렵고, 최근 6개월 내 신규·대환·만기연장 채무는 조정 대상에서 제외될 수 있습니다.',
      reductionSummary: '제외 채무 비중에 따라 조정 가능 여부 결정',
      durationSummary: '사전 상담 후 경로 확정 권장',
      tone: 'amber',
      details: [
        {
          bold: '제외 업종 해당 시:',
          text: ' 새출발기금 대신 ',
          bold2: '신용회복위원회(1600-5500) 또는 개인회생(법원)',
          text2: ' 경로로 진행해야 합니다.',
        },
        {
          bold: '최근 6개월 신규·갱신 채무:',
          text: ' 만기연장·대환 건이 포함될 수 있어 해당 채무가 빠진 상태에서 조정이 유리한지 먼저 확인하세요.',
        },
        {
          bold: '담보·무담보 구성:',
          text: ' 현재 선택한 구성(',
          bold2: nsfDetail.collateral ? NSF_COLLATERAL_LABELS[nsfDetail.collateral] : '미선택',
          text2: ')에 따라 승인 시 매입형/중개형이 달라집니다.',
        },
      ],
      altNote:
        '만기연장 시점이 다가오는 대출이 있다면 연장 실행 전에 공식 콜센터(1660-1378)로 먼저 상담하시는 것이 유리합니다.',
      phone: '1660-1378',
      orgLabel: '새출발기금 대표번호',
      goTimelineOrg: 'nsf',
      suggestRehab: true,
      answeredDetailCount,
      isDetailComplete,
    };
  }

  // 3) 90+ days overdue (부실차주)
  if (isD90) {
    const assetReduction =
      nsfDetail.assetLevel === 'vulnerable'
        ? '순부채 기준 최대 90% 원금 감면 우대 (취·창업 이수 시 추가 우대 검토)'
        : nsfDetail.assetLevel === 'high_asset'
          ? '보유 재산 반영으로 감면폭이 낮거나 없을 수 있음 (기간 연장·거치 중심)'
          : '보유 재산 반영 순부채 기준 60~80% 원금 감면 심사';

    if (nsfDetail.collateral === 'collateral_only') {
      return {
        track: 'mediation_collateral',
        trackLabel: '중개형 (부실차주 · 담보 중심)',
        agencySummary: '신용회복위원회 (중개형)',
        badge: '새출발기금 · 중개형 (담보대출)',
        title: '새출발기금 중개형 (담보대출 채무조정)',
        subtitle:
          '90일 이상 연체된 부실차주라도 부동산 등 담보대출은 캠코가 채권을 매입하지 않고 신용회복위원회가 중개형으로 조정합니다.',
        reductionSummary: '원칙적 원금 감면 없음 (금리·상환기간 조정)',
        durationSummary: '평균 약 2~3개월',
        tone: 'indigo',
        details: [
          {
            bold: '진행 방식:',
            text: ' 채권 매입 없이 ',
            bold2: '신용회복위원회(중개형)',
            text2: '가 채권금융회사와 금리·상환기간을 조정합니다.',
          },
          {
            bold: '주요 지원:',
            text: ' 원금 감면은 없으나 연체이자 감면, 금리 조정, 최장 20년(부동산 담보 등) 분할상환·거치기간(최대 1~3년) 부여.',
          },
          {
            bold: '유의 사항:',
            text: ' 협약 채권자 동의가 필요하며, 신용·보증부 채무가 따로 있다면 해당 건만 매입형으로 나뉘어 진행됩니다.',
          },
        ],
        altNote:
          '담보대출 유지가 부담되거나 신용 채무가 섞여 있다면 1660-1378 상담 시 채권별 처리 방식을 정확히 구분해 확인하세요.',
        phone: '1660-1378',
        orgLabel: '새출발기금 (중개형 연계 1600-5500)',
        goTimelineOrg: 'nsf',
        suggestRehab: false,
        answeredDetailCount,
        isDetailComplete,
      };
    }

    if (nsfDetail.collateral === 'mixed') {
      return {
        track: 'hybrid',
        trackLabel: '매입형 + 중개형 혼합 진행',
        agencySummary: '신용·보증(캠코 매입형) + 담보(신복위 중개형)',
        badge: '새출발기금 · 매입형 + 중개형 혼합',
        title: '새출발기금 부실차주 (매입형 · 중개형 병행)',
        subtitle:
          '90일 이상 연체 상태에서 신용·보증부 채무와 담보대출이 함께 있다면 채무 종류별로 캠코 매입형과 신복위 중개형이 나뉘어 진행됩니다.',
        reductionSummary: `무담보: ${assetReduction} / 담보: 원금 감면 없음`,
        durationSummary: '평균 약 3~4개월 (보증·담보 혼합 시 더 길어질 수 있음)',
        tone: 'teal',
        details: [
          {
            bold: '신용·보증부 채무 (캠코 매입형):',
            text: ` ${assetReduction}.`,
          },
          {
            bold: '담보대출 (신복위 중개형):',
            text: ' 원금 감면 없이 금리 조정 및 장기 분할상환(부동산 담보 최장 20년, 거치 최대 1~3년)으로 조정.',
          },
          {
            bold: '추심 중단:',
            text: ' 신청 익일부터 신청 대상 채무의 추심 및 강제집행이 중지됩니다.',
          },
        ],
        altNote:
          nsfDetail.assetLevel === 'high_asset'
            ? '보유 재산이 많아 순부채 감면이 거의 없다면 신복위 개인워크아웃이나 상환유예 조건과 비교해 보세요.'
            : '신청 전 비상장주식·예금·임대보증금·가상자산 등 재산 증빙 자료를 미리 준비하면 보완 요청 지연을 줄일 수 있습니다.',
        phone: '1660-1378',
        orgLabel: '새출발기금 대표번호',
        goTimelineOrg: 'nsf',
        suggestRehab: nsfDetail.assetLevel === 'high_asset',
        answeredDetailCount,
        isDetailComplete,
      };
    }

    return {
      track: 'purchase',
      trackLabel: '매입형 (부실차주 · 무담보 중심)',
      agencySummary: '캠코 · 새출발기금 (매입형)',
      badge: '새출발기금 · 매입형 (부실차주)',
      title: '새출발기금 매입형 (부실차주)',
      subtitle:
        '2020년 4월~2025년 6월 사업 영위 소상공인이며 90일 이상 연체된 무담보(신용·보증) 채무 중심이므로 캠코 매입형 요건에 부합할 가능성이 높습니다.',
      reductionSummary: assetReduction,
      durationSummary: '평균 약 3~4개월',
      tone: 'teal',
      details: [
        {
          bold: '진행 방식:',
          text: ' 한국자산관리공사(캠코)가 금융회사 채권을 ',
          bold2: '직접 매입',
          text2: '해 채무조정을 진행합니다.',
        },
        {
          bold: '예상 원금 감면:',
          text: ` ${assetReduction}.`,
        },
        {
          bold: '상환 조건 · 추심 중단:',
          text: ' 거치기간 최대 1~3년, 최장 10~20년 분할상환 검토. 신청 익일부터 추심 중단 및 강제집행 중지가 적용됩니다.',
        },
      ],
      altNote:
        nsfDetail.assetLevel === 'high_asset'
          ? '보유 재산이 많아 원금 감면 폭이 작을 수 있으므로, 월 변제금 부담을 고려해 상환기간 조정 및 신복위 조건도 비교해 보세요.'
          : '매입형은 취소 시 90일간 재신청이 제한되며, 재산 자료(예금·임대차보증금·비상장주식 등)를 정확히 제출해야 합니다.',
      phone: '1660-1378',
      orgLabel: '새출발기금 대표번호',
      goTimelineOrg: 'nsf',
      suggestRehab: nsfDetail.assetLevel === 'high_asset',
      answeredDetailCount,
      isDetailComplete,
    };
  }

  // 4) Under 90 days overdue (부실우려차주 후보)
  if (delinquency === 'd30' && nsfDetail.riskReason === 'none_risk') {
    return {
      track: 'ccrs_fast',
      trackLabel: '부실우려 미해당 가능 · 신속채무조정 비교',
      agencySummary: '신용회복위원회 신속채무조정 권장',
      badge: '새출발기금 중개형 미해당 가능',
      title: '부실우려 요건 미충족 가능 — 신복위 신속채무조정 비교',
      subtitle:
        '연체 10일 미만(또는 정상 상환) 상태이면서 폐업·6개월 이상 장기휴업·세금체납·만기연장 거절·신용하위 10% 등에 해당하지 않으면 새출발기금 중개형 신청이 어려울 수 있습니다.',
      reductionSummary: '원칙적 원금 감면 없음 (이자율 30~50% 인하 중심)',
      durationSummary: '신복위 심사 약 1~2개월',
      tone: 'blue',
      details: [
        {
          bold: '새출발기금 부실우려 기준:',
          text: ' 연체 10~89일 이하, 또는 연체 없더라도 폐업·6개월 이상 휴업·세금 체납·만기연장 거절·신용평점 하위 10% 중 하나 이상이 필요합니다.',
        },
        {
          bold: '대안 (신속채무조정):',
          text: ' 신용점수 하락을 최소화하며 이자율 30~50% 인하, 최장 120개월 분할상환, 상환유예(최장 3년)를 지원합니다.',
        },
        {
          bold: '추심 중단:',
          text: ' 신청 다음 날부터 추심이 중단됩니다.',
        },
      ],
      altNote:
        '휴·폐업 계획이 있거나 신용평점 하위 10%·만기연장 거절 여부를 아직 확인하지 못했다면 1660-1378 상담으로 먼저 체크해 보세요.',
      phone: '1600-5500',
      orgLabel: '신용회복위원회 대표번호',
      goTimelineOrg: 'ccrs',
      suggestRehab: false,
      answeredDetailCount,
      isDetailComplete,
    };
  }

  // Confirmed mediation track (부실우려차주)
  const reasonNote =
    delinquency === 'd89'
      ? '연체 31~89일 구간으로 부실우려차주 연체 요건(10~89일) 충족'
      : nsfDetail.riskReason
        ? NSF_RISK_REASON_LABELS[nsfDetail.riskReason]
        : '10~89일 연체 또는 폐업·휴업·신용위험 사유 확인 필요';

  return {
    track: 'mediation',
    trackLabel: '중개형 (부실우려차주)',
    agencySummary: '신용회복위원회 (중개형)',
    badge: '새출발기금 · 중개형 (부실우려차주)',
    title: '새출발기금 중개형 (부실우려차주)',
    subtitle:
      '연체 90일 미만 단계의 부실우려차주라면 채권 매입 없이 신용회복위원회가 채권자와 차주 사이에서 금리·상환기간을 조정하는 중개형으로 진행됩니다.',
    reductionSummary: '원칙적 원금 감면 없음 (금리 인하 · 연체이자 감면 · 기간 연장)',
    durationSummary: '평균 약 2~3개월',
    tone: 'indigo',
    details: [
      {
        bold: '인정 사유:',
        text: ` ${reasonNote}.`,
      },
      {
        bold: '진행 기관 · 방식:',
        text: ' 채권 매입 없이 ',
        bold2: '신용회복위원회(중개형)',
        text2: '가 협약 채권자 동의를 거쳐 조정합니다.',
      },
      {
        bold: '주요 지원:',
        text: ' 금리 조정, 상환기간 연장(최장 10년, 부동산 담보 최장 20년), 거치기간 최대 1~3년.',
      },
    ],
    altNote:
      delinquency === 'd30' && !nsfDetail.riskReason
        ? '연체 10일 미만·정상 상환 중이라면 위 세부 문항(Q5)에서 부실우려 인정 사유를 선택해 중개형 충족 여부를 정확히 확인해 보세요.'
        : '중개형 진행 중 채권기관 부동의로 채권자가 변경되면 신용카드 사용이 제한될 수 있으므로 체크카드·현금 결제 전환 계획을 미리 세워두세요.',
    phone: '1660-1378',
    orgLabel: '새출발기금 (중개형 상담 1600-5500 연계)',
    goTimelineOrg: 'nsf',
    suggestRehab: false,
    answeredDetailCount,
    isDetailComplete,
  };
}

export type TimelineOrg = 'ccrs' | 'nsf';

export interface TimelineStep {
  num: string;
  title: string;
  summary: string;
  points: {
    prefix?: string;
    bold?: string;
    middle?: string;
    bold2?: string;
    suffix?: string;
    text?: string;
  }[];
}

export interface TimelineDataset {
  accent: 'blue' | 'teal';
  steps: TimelineStep[];
}

export const TIMELINE_DATA: Record<TimelineOrg, TimelineDataset> = {
  ccrs: {
    accent: 'blue',
    steps: [
      {
        num: '1',
        title: '상담 · 신청',
        summary:
          '콜센터(1600-5500), 사이버 상담부(cyber.ccrs.or.kr), 모바일 앱 또는 서민금융통합지원센터 방문으로 신청합니다.',
        points: [
          {
            text: '연체일수(30일 이하 / 31~89일 / 90일 이상)에 따라 신속·사전·개인워크아웃이 자동 구분됩니다.',
          },
          {
            text: '최근 6개월 내 신규 채무가 총 채무원금의 30% 이상이면 지원이 제한될 수 있습니다.',
          },
        ],
      },
      {
        num: '2',
        title: '채무 · 소득 서류 확인 및 접수 통지',
        summary:
          '신분증, 소득·재산 확인 자료를 제출하고 접수가 완료되면 채권금융회사에 통지됩니다.',
        points: [
          {
            text: '원칙적으로 신청 다음 날(익일)부터 신청 대상 채무에 대한 추심이 중단됩니다.',
          },
          {
            text: '접수 직후 1~2일 내 전산 반영 시차로 연락이 올 수 있으니 즉시 입금하지 말고 기록해 두세요.',
          },
        ],
      },
      {
        num: '3',
        title: '채권자 동의 · 심의',
        summary: '심의위원회가 상환계획안을 마련해 협약 채권금융회사의 동의를 구합니다.',
        points: [
          {
            text: '협약에 따른 합의 절차이므로 일정 비율 이상의 채권자 동의가 필요합니다.',
          },
          {
            text: '소득·재산이 충분하다고 판단되거나 특정 채권자가 부동의하면 기각될 수 있으며, 소상공인이라면 새출발기금 경로도 함께 검토합니다.',
          },
        ],
      },
      {
        num: '4',
        title: '확정 · 상환',
        summary: '동의가 완료되면 확정 안내를 받고 약정된 일정에 따라 분할상환을 시작합니다.',
        points: [
          {
            text: '확정 후 3회 이상 연체가 지속되면 채무조정 효력이 상실되고 추심이 재개될 수 있습니다.',
          },
          {
            text: '일시적 상환 곤란이 생기면 연체 전에 콜센터(1600-5500)로 상환유예를 상담하세요.',
          },
        ],
      },
    ],
  },
  nsf: {
    accent: 'teal',
    steps: [
      {
        num: '1',
        title: '본인인증 · 자격 확인',
        summary:
          '새출발기금 공식 플랫폼(온라인) 또는 방문 창구에서 2020년 4월~2025년 6월 사업 영위 이력과 지원 대상을 확인합니다.',
        points: [
          {
            text: '개인사업자·법인 소상공인(휴·폐업자, 프리랜서·특고 포함)이 대상이며 폐업 법인은 제외됩니다.',
          },
          {
            text: '부동산 임대업, 법무·회계·세무 등 정책자금 융자제외 업종은 신청할 수 없습니다.',
          },
        ],
      },
      {
        num: '2',
        title: '채무내역 조회 · 접수',
        summary:
          '협약 금융기관·공공기관의 사업자대출 및 관련 가계대출 내역을 조회하고 신청을 접수합니다.',
        points: [
          {
            text: '신청 익일부터 추심 중단 및 강제집행 중지가 적용됩니다.',
          },
          {
            text: '사업자등록·휴폐업증명, 예금·임대차보증금·부동산 등 재산·소득 증빙을 정확히 준비하세요.',
          },
        ],
      },
      {
        num: '3',
        title: '심사 및 채권자 동의 / 매입',
        summary:
          '부실우려차주는 신용회복위원회(중개형), 부실차주는 캠코(매입형)를 통해 진행됩니다.',
        points: [
          {
            bold: '부실우려차주(신복위):',
            suffix: ' 협약 채권자 동의를 거쳐 금리 조정·상환기간 연장 진행.',
          },
          {
            bold: '부실차주(캠코):',
            suffix: ' 신용·보증 채무를 캠코가 매입해 순부채 기준 원금 조정 진행(담보대출은 신복위 중개형).',
          },
          {
            prefix: '채권 양도는 금융사가 사전 통지만 하면 되는 절차입니다. 심사 중 ‘양도 신청·동의·입금’ 연락이 오면 바로 응하지 말고 ',
            bold: '1660-1378',
            suffix: '로 확인하세요.',
          },
        ],
      },
      {
        num: '4',
        title: '약정 체결 · 분할상환',
        summary:
          '최종 심사와 조정안이 확정되면 약정을 체결하고 거치기간·분할상환 일정에 따라 납부를 시작합니다.',
        points: [
          {
            text: '안내받은 초안이나 예상액을 최종 약정으로 보지 말고 확정 약정서와 첫 납부일을 확인하세요.',
          },
          {
            text: '새출발기금은 대표 콜센터(1660-1378) 외 번호로 연락하지 않음을 항상 기억하세요.',
          },
        ],
      },
    ],
  },
};

export interface ChecklistItem {
  id: string;
  label: string;
}

export const DOC_CHECKLIST_ITEMS: ChecklistItem[] = [
  { id: 'doc_id', label: '신분증 및 본인인증 수단 (공동인증서·간편인증 등)' },
  { id: 'doc_biz', label: '사업자등록증 또는 휴·폐업사실증명 (해당자)' },
  { id: 'doc_debt', label: '채권자별 채무 내역 (원금·연체일수·담보·보증 여부)' },
  { id: 'doc_income', label: '소득 증빙 자료 (급여명세서, 소득금액증명원 등)' },
  { id: 'doc_asset', label: '재산 자료 (예·적금 잔액, 임대차계약서, 부동산·차량 등)' },
  { id: 'doc_vuln', label: '추가 자격 증빙 (기초수급·장애·저소득 해당 시)' },
];

export const CONTACT_CHECKLIST_ITEMS: ChecklistItem[] = [
  { id: 'cnt_record', label: '연락 온 날짜 · 시간 · 업체명(번호) · 요구 내용 기록' },
  { id: 'cnt_no_pay', label: '확인되지 않은 ‘양도 동의·선입금’ 요구에 즉시 응하지 않기' },
  { id: 'cnt_no_info', label: '문자 링크(URL) 클릭 및 신분증·비밀번호 전달 거절' },
  { id: 'cnt_verify', label: '공식 대표번호(1600-5500 / 1660-1378)로 직접 재확인' },
];

export interface ContactLog {
  id: string;
  date: string;
  time: string;
  org: string;
  content: string;
}

export type ReviewCategory = 'all' | 'contact' | 'duration' | 'rejection' | 'prep';

export interface UserReviewEntry {
  id: string;
  category: Exclude<ReviewCategory, 'all'>;
  title: string;
  content: string;
  tip?: string;
  author?: string;
  createdAt: string;
}

export const REVIEW_CATEGORY_META: Record<
  Exclude<ReviewCategory, 'all'>,
  { label: string; badgeText: string; badgeClass: string }
> = {
  contact: {
    label: '독촉·연락 대처',
    badgeText: '독촉 · 연락 대처',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/70',
  },
  duration: {
    label: '소요 기간·취소',
    badgeText: '소요 기간 · 취소',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/70',
  },
  rejection: {
    label: '부동의·카드·갱신',
    badgeText: '부동의 · 카드 · 갱신',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
  },
  prep: {
    label: '신청 전 준비',
    badgeText: '신청 전 준비',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/70',
  },
};

export interface ReviewCardData {
  id: string;
  category: Exclude<ReviewCategory, 'all'>;
  badgeText: string;
  badgeClass: string;
  sourceMeta: string;
  title: string;
  bodyParts: { text?: string; bold?: string }[];
  tip: string;
  sourceLabel: string;
  links: { label: string; href: string }[];
}

export const REVIEW_CARDS: ReviewCardData[] = [
  {
    id: 'rv-1',
    category: 'contact',
    badgeText: '독촉 · 연락 대처',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/70',
    sourceMeta: '티스토리 개인 후기',
    title: '신청 직후에도 독촉 전화가 왔을 때, 접수번호가 결정적',
    bodyParts: [
      {
        text: '연체 31일 이상으로 새출발기금을 접수한 신청자 후기에 따르면, 전산 반영 시차 때문에 채권자 독촉 부서가 신청 사실을 아직 모르는 경우가 있었습니다. 전화를 받아 ',
      },
      { bold: '채무조정 신청 사실과 발급받은 ‘접수번호’를 알려주자' },
      { text: ' 그 이후 독촉이 멈췄다는 경험이 공유되었습니다.' },
    ],
    tip: '접수 직후에는 문자·통화로 접수번호를 바로 볼 수 있게 저장해 두고, 카드사 등 독촉이 잦은 채권자는 감정적 대응 대신 접수 사실과 날짜만 짧게 전달하세요.',
    sourceLabel: '출처 유형: 개인 체험 블로그',
    links: [{ label: '원문 참고 (tistory)', href: 'https://shworld.tistory.com/247' }],
  },
  {
    id: 'rv-2',
    category: 'duration',
    badgeText: '소요 기간 · 대기',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/70',
    sourceMeta: '후기 · FAQ 종합',
    title: '약정 확정까지 2~4개월, 생각보다 길어지는 대기 기간',
    bodyParts: [
      { text: '공개 후기와 FAQ 안내를 보면 ' },
      { bold: '중개형은 평균 2~3개월, 매입형은 약 3~4개월' },
      {
        text: '이 걸리며, 보증부채권 등이 섞이면 더 길어질 수 있습니다. 이 기간에 진행 상황이 바로 보이지 않아 불안하고 답답했다는 반응이 많습니다.',
      },
    ],
    tip: '안내받은 초안이나 예상 금액을 최종 약정으로 단정하지 말고, 대기하는 몇 달 동안은 생활비와 조정 미포함 채무 상환 자금을 최대한 모아두는 데 활용하는 편이 유리하다는 후기가 있습니다.',
    sourceLabel: '출처: 지자체 게시판 · 정보 가이드',
    links: [
      { label: '가이드 보기', href: 'https://nanufin.com/repayment/new-start-fund/' },
      {
        label: '게시판 글',
        href: 'https://www.jeonju.go.kr/wansangu/planweb/board/view.9is?dataUid=9be517a89997d5cf0199db56a7a908d6&&contentUid=ff8080818990c349018acafad6872901&boardUid=ff8080818990c349018b1db7a48b4b29&page=34',
      },
    ],
  },
  {
    id: 'rv-3',
    category: 'duration',
    badgeText: '소요 기간 · 취소 주의',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/70',
    sourceMeta: '제도 정리 · FAQ',
    title: '중도 취소하면 90일 동안 재신청이 제한되는 점 주의',
    bodyParts: [
      {
        text: '심사 도중 조건이 예상과 다르거나 다른 방법을 고민하다 신청을 취소하는 경우도 있습니다. 새출발기금 안내 기준 매입형은 신청한 달의 다음 달 15일까지, 중개형은 확정 전까지 취소할 수 있지만 ',
      },
      { bold: '취소일로부터 90일 동안 재신청할 수 없습니다.' },
    ],
    tip: '급하게 접수한 뒤 번복하기보다, 신청 전에 조정 제외 채무와 월 예상 상환액, 담보대출 처리 방식을 먼저 파악해 두세요.',
    sourceLabel: '출처 유형: 채무조정 정보 정리',
    links: [{ label: '원문 참고 (nanufin)', href: 'https://nanufin.com/repayment/new-start-fund/' }],
  },
  {
    id: 'rv-4',
    category: 'rejection',
    badgeText: '부동의 · 카드 · 갱신',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
    sourceMeta: '티스토리 해설 글',
    title: '만기연장·대환 6개월 제한과 카드 사용 중단 변수',
    bodyParts: [
      { text: '신청일 기준 ' },
      { bold: '6개월 내 새로 받은 대출은 물론 대환·만기연장(갱신) 건' },
      {
        text: '도 제외 대상이 될 수 있어, 갱신 시점이 다가온다면 연장 전에 상담을 서두르는 편이 낫다는 조언이 많습니다. 또한 부실우려차주라도 채권기관 부동의로 채권자가 변경되면 신용카드 사용이 제한될 수 있습니다.',
      },
    ],
    tip: '자영업자는 매입·결제에 쓰는 카드 정지가 생업에 직격탄이 될 수 있으므로, 신청 전에 체크카드·현금 결제 전환 계획을 미리 세워두세요.',
    sourceLabel: '출처 유형: 채무조정 정보 블로그',
    links: [{ label: '원문 참고 (tistory)', href: 'https://damagochiofrich.tistory.com/7' }],
  },
  {
    id: 'rv-5',
    category: 'rejection',
    badgeText: '부동의 · 대안 경로',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
    sourceMeta: '블로그 · 사례 정리',
    title: '금융사별 부동의 가능성과 분할 처리 사례',
    bodyParts: [
      {
        text: '리볼빙이나 고금리 카드 채권 비중이 큰 경우, 또는 상환 능력이 충분하다고 판단되면 신복위 심사에서 채권자 부동의가 나올 수 있습니다. 실제 블로그 후기 중에는 채무 성격에 따라 일부는 새출발기금으로, 나머지 채무는 신복위 개인워크아웃으로 나누어 정리한 사례도 확인됩니다.',
      },
    ],
    tip: '부동의 연락을 받더라도 바로 포기하지 말고, 새출발기금 전환 가능 여부나 개인회생(채권자 동의 불필요) 등 다음 경로를 순서대로 비교해 보세요.',
    sourceLabel: '출처: 개인·정보 블로그',
    links: [
      {
        label: '사례 보기',
        href: 'https://economicedge1.tistory.com/entry/%EB%B6%80%EC%B1%84%ED%99%95%EC%9D%B8%EC%84%9C',
      },
      {
        label: '심사 차이 글',
        href: 'https://loanspot3.tistory.com/m/entry/%EB%8C%80%EC%B6%9C-%EC%B1%84%EB%AC%B4-%EC%A1%B0%EC%A0%95-%EA%B8%88%EC%9C%B5%EC%82%AC%EB%B3%84-%EC%8B%AC%EC%82%AC-%EC%B0%A8%EC%9D%B4-%EA%B8%B0%EB%B0%98%EC%9D%98-%EC%B9%B4%EB%93%9C%EC%82%AC-%EB%A6%AC%EB%B3%BC%EB%B9%99-%EB%B0%8F-%EA%B3%A0%EA%B8%88%EB%A6%AC-%EC%B1%84%EA%B6%8C-%EC%A1%B0%EC%A0%95-%EA%B8%B0%EC%88%A0',
      },
    ],
  },
  {
    id: 'rv-6',
    category: 'prep',
    badgeText: '신청 전 준비',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/70',
    sourceMeta: '가이드 · 신청자 팁',
    title: '보완 요청으로 늦어지지 않게 미리 챙기면 좋은 자료',
    bodyParts: [
      { text: '실제 신청 과정에서는 입력한 정보와 실제 내역이 다르거나 서류가 빠져 ' },
      { bold: '보완 요청' },
      {
        text: '이 오면서 심사가 길어지는 일이 잦습니다. 사업장이 여러 곳이면 각 이력을 따로 정리하고, 법인 소상공인은 소상공인 확인서를 미리 발급해 두는 것이 도움이 됩니다.',
      },
    ],
    tip: '매입형 신청자는 비상장주식 보유내역(미보유여도 이름·조회일시 포함 홈택스 화면)과 가상자산 거래소 잔고증명 등 요구되기 쉬운 재산 자료를 사전에 확인해 두세요.',
    sourceLabel: '출처 유형: 채무조정 정보 가이드',
    links: [{ label: '원문 참고 (nanufin)', href: 'https://nanufin.com/repayment/new-start-fund/' }],
  },
];
