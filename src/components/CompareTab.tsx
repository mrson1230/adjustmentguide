import { Scale } from 'lucide-react';
import { useState } from 'react';

type CompareFilter = 'all' | 'ccrs' | 'nsf' | 'rehab';

interface CompareTabProps {
  onCopyPhone: (phone: string) => void;
}

export function CompareTab({ onCopyPhone }: CompareTabProps) {
  const [filter, setFilter] = useState<CompareFilter>('all');

  const filterBtnClass = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              신용회복위원회 · 새출발기금 · 개인회생 3자 비교
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              세 가지 대표 제도의 핵심 차이를 비교해 내 상황에 맞는 경로를 확인하세요.
            </p>
          </div>
          <div
            className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 self-start sm:self-auto gap-0.5"
            role="group"
            aria-label="비교 보기 필터"
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={filterBtnClass(filter === 'all')}
            >
              전체 비교
            </button>
            <button
              type="button"
              onClick={() => setFilter('ccrs')}
              className={filterBtnClass(filter === 'ccrs')}
            >
              신복위
            </button>
            <button
              type="button"
              onClick={() => setFilter('nsf')}
              className={filterBtnClass(filter === 'nsf')}
            >
              새출발기금
            </button>
            <button
              type="button"
              onClick={() => setFilter('rehab')}
              className={filterBtnClass(filter === 'rehab')}
            >
              개인회생(법원)
            </button>
          </div>
        </div>

        {/* Summary Cards Grid */}
        <div
          className={`mt-6 grid grid-cols-1 gap-4 ${
            filter === 'all' ? 'md:grid-cols-3' : ''
          }`}
        >
          {/* CCRS Card */}
          {(filter === 'all' || filter === 'ccrs') && (
            <article className="rounded-2xl border border-blue-200/80 bg-gradient-to-b from-blue-50/60 to-white p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 mb-2">
                    개인 · 일반 채무자
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">신용회복위원회</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onCopyPhone('1600-5500')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors shrink-0 cursor-pointer"
                >
                  1600-5500
                </button>
              </div>
              <dl className="space-y-2.5 text-xs sm:text-sm flex-1">
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">지원 대상</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    협약 금융권 채무가 있는 개인(총 15억 이하, 무담보 5억·담보 10억).
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">연체 기준</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    신속(30일↓) · 사전(31~89일) · 개인워크아웃(90일↑)
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">원금 감면 / 기간</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    주로 개인워크아웃·취약계층 특례. 최장 10년(120개월) 분할상환.
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">채권자 동의 여부</dt>
                  <dd className="text-slate-800 mt-0.5 font-semibold text-blue-800">
                    필요 (협약 금융기관 합의)
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-slate-500">핵심 특징</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    법원 절차보다 간편하며 신청 익일부터 추심 중단.
                  </dd>
                </div>
              </dl>
            </article>
          )}

          {/* New Start Fund Card */}
          {(filter === 'all' || filter === 'nsf') && (
            <article className="rounded-2xl border border-teal-200/80 bg-gradient-to-b from-teal-50/60 to-white p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 mb-2">
                    소상공인 · 자영업자
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">새출발기금</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onCopyPhone('1660-1378')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-teal-600 text-white hover:bg-teal-700 transition-colors shrink-0 cursor-pointer"
                >
                  1660-1378
                </button>
              </div>
              <dl className="space-y-2.5 text-xs sm:text-sm flex-1">
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">지원 대상</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    <strong>2020.4 ~ 2025.6</strong> 사업 영위 소상공인(휴·폐업, 프리랜서 포함 / 폐업 법인 제외). 총 15억 이하.
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">진행 유형</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    부실우려(신복위 중개형) · 부실차주 90일↑(캠코 매입형)
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">원금 감면 / 기간</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    부실차주 순부채 <strong>0~80%</strong>(취약계층 최대 90%). 거치 최대 3년·최장 20년.
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">채권자 동의 여부</dt>
                  <dd className="text-slate-800 mt-0.5 font-semibold text-teal-800">
                    중개형 필요 / 매입형 캠코 매입
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-slate-500">핵심 특징</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    신청 익일 추심 중단·강제집행 중지. 담보대출은 중개형 진행.
                  </dd>
                </div>
              </dl>
            </article>
          )}

          {/* Personal Rehabilitation Card */}
          {(filter === 'all' || filter === 'rehab') && (
            <article className="rounded-2xl border border-indigo-200/80 bg-gradient-to-b from-indigo-50/60 to-white p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 mb-2">
                    법원 인가 절차
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">개인회생 (법원)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onCopyPhone('132')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shrink-0 cursor-pointer"
                >
                  국번없이 132
                </button>
              </div>
              <dl className="space-y-2.5 text-xs sm:text-sm flex-1">
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">지원 대상</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    계속·반복적 소득이 있는 개인(무담보 <strong>10억 이하</strong> · 담보 <strong>15억 이하</strong>).
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">포함 채무 범위</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    금융권 외 <strong>비협약 대부업·개인 사채·보증 채무</strong> 폭넓게 포함(세금·벌금 등 면책제외).
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">원금 감면 / 기간</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    소득에서 최저생계비를 뺀 가용소득으로 <strong>원칙 3년</strong>(최장 5년) 변제 후 잔여 면책.
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-2">
                  <dt className="text-[11px] font-semibold text-slate-500">채권자 동의 여부</dt>
                  <dd className="text-slate-800 mt-0.5 font-semibold text-indigo-800">
                    불필요 (법원 직권 인가)
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-slate-500">핵심 특징</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    부동의 우려가 크거나 사채·비협약 채무 비중이 높을 때 핵심 대안.
                  </dd>
                </div>
              </dl>
            </article>
          )}
        </div>

        {/* 4-Column Comparison Table */}
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm min-w-[680px]">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 w-[18%]">구분</th>
                <th className="px-4 py-3 w-[27%] text-blue-800">신용회복위원회</th>
                <th className="px-4 py-3 w-[28%] text-teal-800">새출발기금</th>
                <th className="px-4 py-3 w-[27%] text-indigo-800">개인회생 (법원)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">주된 대상</td>
                <td className="px-4 py-3 text-slate-700">협약 금융권 채무 개인 전반</td>
                <td className="px-4 py-3 text-slate-700">2020.4~2025.6 사업 영위 소상공인</td>
                <td className="px-4 py-3 text-slate-700">지속 소득이 있는 과다채무 개인</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">채무 한도</td>
                <td className="px-4 py-3 text-slate-700">총 15억 (무담보 5억 + 담보 10억)</td>
                <td className="px-4 py-3 text-slate-700">총 15억 (무담보 5억 + 담보 10억)</td>
                <td className="px-4 py-3 text-slate-700">무담보 10억 · 담보 15억 이하</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">채권자 동의</td>
                <td className="px-4 py-3 text-slate-700 font-semibold">필요 (합의 절차)</td>
                <td className="px-4 py-3 text-slate-700 font-semibold">중개형 필요 / 매입형 매입</td>
                <td className="px-4 py-3 text-indigo-800 font-semibold">불필요 (법원 인가)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">비협약·사채</td>
                <td className="px-4 py-3 text-slate-700">포함 제한</td>
                <td className="px-4 py-3 text-slate-700">포함 제한</td>
                <td className="px-4 py-3 text-slate-700 font-semibold">포함 가능 (면책제외 제외)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">상환/변제 기간</td>
                <td className="px-4 py-3 text-slate-700">최장 10년 (120개월)</td>
                <td className="px-4 py-3 text-slate-700">거치 최대 3년 · 최장 20년</td>
                <td className="px-4 py-3 text-slate-700">원칙 3년 (최장 5년)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">추심 중단 시점</td>
                <td className="px-4 py-3 text-slate-700">신청 다음 날(익일)</td>
                <td className="px-4 py-3 text-slate-700">신청 익일 (+강제집행 중지)</td>
                <td className="px-4 py-3 text-slate-700">금지명령 결정 후</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-700 bg-slate-50/50">공식 확인처</td>
                <td className="px-4 py-3 font-bold text-blue-700">1600-5500</td>
                <td className="px-4 py-3 font-bold text-teal-700">1660-1378</td>
                <td className="px-4 py-3 font-bold text-indigo-700">대한법률구조공단 132</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Tip Box */}
        <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-200/80 text-slate-700 flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            <strong className="text-slate-900">어느 순서로 검토하면 좋을까요?</strong> 협약
            금융권 채무 중심이라면 비용과 절차가 간편한 <strong>신용회복위원회 · 새출발기금</strong>
            을 먼저 확인하고, 금융사 부동의·채무 한도 초과·사채 비중 과다 시{' '}
            <strong>개인회생(법원 절차)</strong>을 병행 검토하는 경우가 많습니다. (무료 법률 상담:
            대한법률구조공단 132)
          </div>
        </div>
      </div>
    </section>
  );
}
