import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';

interface FaqTabProps {
  onCopyPhone: (phone: string) => void;
  onCopyText: (text: string, successMsg?: string) => void;
}

const CALL_SCRIPTS = [
  {
    id: 'after_apply',
    badge: '접수 직후 독촉 전화',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/70',
    title: '전산 반영 시차로 독촉이 올 때',
    script:
      '“안녕하세요. 현재 [신용회복위원회 / 새출발기금]에 채무조정을 정식으로 접수한 상태이며, 접수번호는 [접수번호]입니다. 전산 반영이 진행 중이니 공식 절차를 통해 확인 부탁드리고, 이후 연락은 삼가 주시기 바랍니다.”',
  },
  {
    id: 'transfer',
    badge: '양도 신청·동의 요구',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
    title: '심사 중 ‘채권 양도 신청·동의’ 연락이 올 때',
    script:
      '“채권 양도는 사전 통지 절차로 알고 있으며, 전화상으로는 동의나 입금을 진행하지 않겠습니다. 소속 기관명과 담당자 성함, 공식 대표번호를 문자로 남겨주시면 새출발기금(1660-1378)에 직접 확인 후 회신하겠습니다.”',
  },
  {
    id: 'upfront',
    badge: '수수료·선입금 의심',
    badgeClass: 'bg-red-50 text-red-800 border-red-200/70',
    title: '승인·감면을 미끼로 선입금·인증을 요구할 때',
    script:
      '“공식 기관에서는 전화로 수수료나 선입금, 인증번호를 요구하지 않습니다. 지금 통화는 종료하고 해당 번호는 공식 기관과 금융감독원(1332)에 확인하겠습니다.”',
  },
];

const PHISHING_CHECKS = [
  {
    id: 'p_010',
    weight: 2,
    label: '010 개인 휴대전화나 낯선 지역번호로 ‘채무조정 승인·감면 확정’ 연락이 왔다',
  },
  {
    id: 'p_pay',
    weight: 3,
    label: '심사 통과·양도 신청·보증금 명목으로 수수료나 선입금을 요구한다',
  },
  {
    id: 'p_url',
    weight: 3,
    label: '문자 링크(URL)를 눌러 앱 설치나 신분증·비밀번호 입력을 유도한다',
  },
  {
    id: 'p_rush',
    weight: 2,
    label: '“오늘 안에 동의하지 않으면 자격이 취소된다”며 즉시 결정을 재촉한다',
  },
  {
    id: 'p_otp',
    weight: 3,
    label: '인증번호(OTP)·계좌 비밀번호·보안카드 번호 전달을 요청한다',
  },
  {
    id: 'p_secret',
    weight: 2,
    label: '“다른 사람이나 공식 콜센터(1660-1378 등)에는 말하지 말라”고 한다',
  },
];

export function FaqTab({ onCopyPhone, onCopyText }: FaqTabProps) {
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({
    faq1: true,
    faq2: true,
    faq3: false,
    faq4: false,
  });
  const [phishingFlags, setPhishingFlags] = useState<Record<string, boolean>>({});

  const toggleFaq = (key: string) => {
    setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const togglePhishing = (id: string) => {
    setPhishingFlags((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const checkedCount = PHISHING_CHECKS.filter((c) => Boolean(phishingFlags[c.id])).length;
  const riskScore = PHISHING_CHECKS.reduce(
    (sum, item) => sum + (phishingFlags[item.id] ? item.weight : 0),
    0,
  );

  const riskLevel =
    riskScore === 0
      ? {
          title: '의심 항목을 선택해 점검하세요',
          desc: '받은 문자나 전화에 해당하는 내용이 있다면 체크해 보세요.',
          box: 'bg-white border-amber-200 text-slate-700',
          badge: 'bg-slate-100 text-slate-600',
          label: '대기 중',
          icon: 'safe' as const,
        }
      : riskScore <= 2
        ? {
            title: '주의 필요 — 공식 번호로 먼저 재확인하세요',
            desc: '일부 주의 신호가 있습니다. 해당 번호로 다시 걸지 말고 공식 대표번호(1600-5500 / 1660-1378)에 직접 확인하세요.',
            box: 'bg-amber-100/70 border-amber-300 text-amber-950',
            badge: 'bg-amber-600 text-white',
            label: `주의 (${checkedCount}개 해당)`,
            icon: 'warn' as const,
          }
        : {
            title: '사칭 위험 높음 — 즉시 통화를 종료하세요',
            desc: '보이스피싱·불법 사칭의 전형적인 특징과 강하게 일치합니다. 절대 송금하거나 링크를 누르지 말고, 이미 정보를 전달했다면 112·금융감독원(1332)에 바로 신고하세요.',
            box: 'bg-red-50 border-red-300 text-red-950',
            badge: 'bg-red-600 text-white',
            label: `위험 높음 (${checkedCount}개 해당)`,
            icon: 'danger' as const,
          };

  return (
    <section className="tab-fade-in space-y-5">
      {/* Call Scripts Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-teal-50 text-teal-700 border border-teal-200/70">
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                전화 왔을 때 그대로 읽는 대응 멘트
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              갑작스러운 연락에 당황하지 않도록 상황별 문구를 미리 준비했습니다. 복사해 메모장에
              저장해 두세요.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {CALL_SCRIPTS.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col gap-2.5"
            >
              <span
                className={`self-start px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${s.badgeClass}`}
              >
                {s.badge}
              </span>
              <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-white p-3 rounded-lg border border-slate-200/80 flex-1">
                {s.script}
              </p>
              <button
                type="button"
                onClick={() => onCopyText(s.script, `'${s.badge}' 대응 멘트를 복사했습니다.`)}
                className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                멘트 복사
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Phishing Self-Diagnosis */}
      <div className="rounded-2xl border border-amber-300/80 bg-amber-50 p-5 sm:p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-amber-100 text-amber-700 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-amber-950">
                사칭 문자·전화 자가진단기
              </h3>
              {checkedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setPhishingFlags({})}
                  className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
                >
                  체크 초기화
                </button>
              )}
            </div>
            <p className="text-xs sm:text-sm text-amber-900/85 mt-1 leading-relaxed">
              새출발기금은 대표 콜센터 <strong>1660-1378</strong> 외 번호로 전화·문자를 드리지
              않습니다. 방금 받은 연락에 해당하는 항목을 모두 눌러 위험도를 확인하세요.
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
              {PHISHING_CHECKS.map((item) => {
                const checked = Boolean(phishingFlags[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => togglePhishing(item.id)}
                    className={`flex items-start gap-2.5 text-left rounded-xl p-3 border transition-all cursor-pointer ${
                      checked
                        ? 'bg-red-50 border-red-300 text-red-950 ring-1 ring-red-200'
                        : 'bg-white/90 border-amber-200/80 text-amber-950 hover:border-amber-400'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 mt-0.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        checked ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-amber-400'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />}
                    </span>
                    <span className="leading-snug">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Risk Assessment Banner */}
            <div className={`mt-4 rounded-xl border p-4 transition-colors ${riskLevel.box}`}>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {riskLevel.icon === 'danger' ? (
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                )}
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${riskLevel.badge}`}>
                  {riskLevel.label}
                </span>
                <span className="text-sm font-bold">{riskLevel.title}</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed opacity-90">{riskLevel.desc}</p>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onCopyPhone('1600-5500')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-blue-700 border border-blue-200 hover:bg-blue-50 transition-colors cursor-pointer"
              >
                신복위 복사: 1600-5500
              </button>
              <button
                type="button"
                onClick={() => onCopyPhone('1660-1378')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-teal-700 border border-teal-200 hover:bg-teal-50 transition-colors cursor-pointer"
              >
                새출발기금 복사: 1660-1378
              </button>
              <button
                type="button"
                onClick={() => onCopyPhone('1332')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                금융감독원: 1332
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* FAQ Accordions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="pb-5 border-b border-slate-100">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">자주 하는 오해 Q&amp;A</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            심사 중 궁금해지는 핵심 기준들을 문답 형식으로 정리했습니다.
          </p>
        </div>

        <div className="mt-5 space-y-3">
          {/* FAQ 1 */}
          <div
            className="accordion-item rounded-xl border border-slate-200 bg-white overflow-hidden"
            data-open={openItems.faq1 ? 'true' : 'false'}
          >
            <button
              type="button"
              onClick={() => toggleFaq('faq1')}
              className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span className="text-sm sm:text-[15px] font-semibold text-slate-900">
                Q. 신청하면 추심 연락이 언제 멈추나요?
              </span>
              <ChevronDown className="accordion-chevron w-5 h-5 text-slate-400 shrink-0" />
            </button>
            <div className="accordion-content">
              <div className="px-4 sm:px-5 pb-4 pt-1 text-sm text-slate-700 leading-relaxed border-t border-slate-100 space-y-2">
                <p>
                  원칙적으로 <strong>접수 통지 / 신청 다음 날(익일)부터</strong> 신청 대상 채무에
                  대한 금융회사의 독촉·추심 연락이 중단됩니다. 새출발기금의 경우 신청 익일부터 추심
                  중단과 함께 강제집행 중지가 적용됩니다.
                </p>
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">
                  단, 비협약 채권이나 전산 반영 시차로 인해 접수 직후 1~2일 내 연락이 올 수
                  있습니다. 이때는 즉시 입금하지 말고 접수 사실과 날짜·업체명을 기록해 두고 공식
                  콜센터에 확인하세요.
                </p>
              </div>
            </div>
          </div>

          {/* FAQ 2 */}
          <div
            className="accordion-item rounded-xl border border-amber-200 bg-amber-50/40 overflow-hidden"
            data-open={openItems.faq2 ? 'true' : 'false'}
          >
            <button
              type="button"
              onClick={() => toggleFaq('faq2')}
              className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-amber-50/80 transition-colors cursor-pointer"
            >
              <span className="text-sm sm:text-[15px] font-semibold text-slate-900">
                Q. 신복위에서 카드사 부동의 후 새출발기금으로 넘어갔는데, 심사 중 ‘채권 양도
                신청’이나 ‘채권 동의’ 연락이 오면?
              </span>
              <ChevronDown className="accordion-chevron w-5 h-5 text-amber-600 shrink-0" />
            </button>
            <div className="accordion-content">
              <div className="px-4 sm:px-5 pb-4 pt-2 text-sm text-slate-800 leading-relaxed border-t border-amber-200/70 space-y-2.5">
                <p>
                  <strong>채권 양도는 금융사가 채무자에게 사전 통지만 하면 되는 절차</strong>이며,
                  채무자가 따로 ‘양도 신청’을 하거나 특정 계좌로 입금할 필요가 없습니다.
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700">
                  <li>
                    전화로 곧바로 동의하거나 돈을 보내지 말고, 먼저{' '}
                    <strong>날짜 · 시간 · 업체명(담당자) · 요구 내용</strong>을 기록하세요.
                  </li>
                  <li>통화 중 개인정보·인증번호·선입금을 요구하면 즉시 끊으세요.</li>
                  <li>
                    새출발기금 공식 콜센터(<strong>1660-1378</strong>) 또는 신용회복위원회(
                    <strong>1600-5500</strong>)에 직접 걸어 실제 진행 안내인지 확인하세요.
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* FAQ 3 */}
          <div
            className="accordion-item rounded-xl border border-slate-200 bg-white overflow-hidden"
            data-open={openItems.faq3 ? 'true' : 'false'}
          >
            <button
              type="button"
              onClick={() => toggleFaq('faq3')}
              className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span className="text-sm sm:text-[15px] font-semibold text-slate-900">
                Q. 개인회생(법원 절차)과 가장 큰 차이는 무엇인가요?
              </span>
              <ChevronDown className="accordion-chevron w-5 h-5 text-slate-400 shrink-0" />
            </button>
            <div className="accordion-content">
              <div className="px-4 sm:px-5 pb-4 pt-1 text-sm text-slate-700 leading-relaxed border-t border-slate-100">
                <p>
                  핵심은 <strong>채권자 동의가 필수인지 여부</strong>입니다. 신용회복위원회와
                  새출발기금 중개형은 협약 금융기관과의 합의 절차라 채권자 동의가 필요합니다. 반면
                  개인회생은 법원이 법적 요건을 충족했다고 판단하면{' '}
                  <strong>채권자 동의 없이도 변제계획을 인가</strong>할 수 있으며, 개인 사채나
                  비협약 대부업 채무까지 포함할 수 있습니다(면책제외 채권 제외).
                </p>
              </div>
            </div>
          </div>

          {/* FAQ 4 */}
          <div
            className="accordion-item rounded-xl border border-slate-200 bg-white overflow-hidden"
            data-open={openItems.faq4 ? 'true' : 'false'}
          >
            <button
              type="button"
              onClick={() => toggleFaq('faq4')}
              className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span className="text-sm sm:text-[15px] font-semibold text-slate-900">
                Q. 부실우려차주와 부실차주는 어디서 진행하나요?
              </span>
              <ChevronDown className="accordion-chevron w-5 h-5 text-slate-400 shrink-0" />
            </button>
            <div className="accordion-content">
              <div className="px-4 sm:px-5 pb-4 pt-1 text-sm text-slate-700 leading-relaxed border-t border-slate-100">
                <p>
                  새출발기금에서 <strong>부실우려차주(중개형)</strong>는{' '}
                  <strong>신용회복위원회</strong>를 통해 금리 조정과 상환기간 연장을 진행합니다.{' '}
                  <strong>부실차주(매입형)</strong>의 신용·보증 채무는{' '}
                  <strong>캠코(한국자산관리공사)</strong>가 채권을 매입해 순부채 기준 원금 조정을
                  진행합니다. 다만 부실차주의 담보대출은 부실우려차주와 동일하게 신복위 중개형
                  절차를 따릅니다.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
