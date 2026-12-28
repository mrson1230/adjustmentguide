import { Check, Download, FileArchive, Printer, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CONTACT_CHECKLIST_ITEMS,
  DOC_CHECKLIST_ITEMS,
  type ChecklistItem,
  type ContactLog,
} from '../data/guideData';

interface ChecklistTabProps {
  checkedMap: Record<string, boolean>;
  contactLogs: ContactLog[];
  onToggleCheck: (id: string, checked: boolean) => void;
  onAddLog: (log: Omit<ContactLog, 'id'>) => void;
  onDeleteLog: (id: string) => void;
  onCopyLogs: () => void;
  onOpenResetModal: () => void;
  onOpenSummary: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onDownloadHtmlZip: () => void;
}

function getCurrentDateTime() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return {
    date: `${yyyy}-${mm}-${dd}`,
    time: `${hh}:${min}`,
  };
}

export function ChecklistTab({
  checkedMap,
  contactLogs,
  onToggleCheck,
  onAddLog,
  onDeleteLog,
  onCopyLogs,
  onOpenResetModal,
  onOpenSummary,
  onExportBackup,
  onImportBackup,
  onDownloadHtmlZip,
}: ChecklistTabProps) {
  const isOfflineFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';
  const initialDT = getCurrentDateTime();
  const [date, setDate] = useState(initialDT.date);
  const [time, setTime] = useState(initialDT.time);
  const [org, setOrg] = useState('');
  const [content, setContent] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allItems = [...DOC_CHECKLIST_ITEMS, ...CONTACT_CHECKLIST_ITEMS];
  const total = allItems.length;
  const done = allItems.filter((item) => Boolean(checkedMap[item.id])).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = date.trim();
    const t = time.trim();
    const o = org.trim();
    const c = content.trim();
    if (!d || !t || !o || !c) return;

    onAddLog({ date: d, time: t, org: o, content: c });
    const nextDT = getCurrentDateTime();
    setDate(nextDT.date);
    setTime(nextDT.time);
    setOrg('');
    setContent('');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const renderGroup = (items: ChecklistItem[]) => (
    <div className="space-y-2.5">
      {items.map((item) => {
        const isChecked = Boolean(checkedMap[item.id]);
        return (
          <label
            key={item.id}
            className="flex items-start gap-2.5 cursor-pointer select-none p-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={isChecked}
              onChange={(e) => onToggleCheck(item.id, e.target.checked)}
            />
            <span
              className={`w-4 h-4 mt-0.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                isChecked ? 'bg-teal-700 border-teal-700' : 'border-slate-300 bg-white'
              }`}
            >
              <Check
                className={`w-3 h-3 text-white stroke-[3] transition-opacity ${
                  isChecked ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </span>
            <span
              className={`text-xs sm:text-sm leading-snug ${
                isChecked ? 'text-slate-500 line-through' : 'text-slate-700'
              }`}
            >
              {item.label}
            </span>
          </label>
        );
      })}
    </div>
  );

  return (
    <section className="tab-fade-in space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              실전 체크리스트 (자동 저장)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              체크한 항목과 기록은 현재 브라우저에 자동 저장되며, 로그인 시 계정과 동기화됩니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={onOpenSummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              상담 요약 인쇄/PDF
            </button>
            <button
              type="button"
              onClick={onOpenResetModal}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              전체 초기화
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 bg-slate-50 rounded-xl p-4 border border-slate-200/70">
          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold mb-2">
            <span className="text-slate-700">체크리스트 진행률</span>
            <span className="text-teal-700 tabular-nums">
              {done} / {total} 완료 ({pct}%)
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-teal-600 rounded-full transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 p-4 sm:p-5 bg-white">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2 mb-3.5">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              신청 전 준비할 자료
            </h3>
            {renderGroup(DOC_CHECKLIST_ITEMS)}
          </div>

          <div className="rounded-xl border border-slate-200 p-4 sm:p-5 bg-white">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2 mb-3.5">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              연락이 왔을 때 바로 확인할 항목
            </h3>
            {renderGroup(CONTACT_CHECKLIST_ITEMS)}
          </div>
        </div>

        {/* Interactive Call / Message Log */}
        <div className="mt-7 pt-6 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">연락 기록장</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                추심·양도·동의 관련 전화나 문자가 왔다면 날짜·시간·업체명·요구 내용을 바로
                남겨두세요.
              </p>
            </div>
            <button
              type="button"
              onClick={onCopyLogs}
              className="self-start sm:self-auto px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 transition-colors cursor-pointer"
            >
              기록 전체 복사
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-slate-50 p-4 rounded-xl border border-slate-200/80"
          >
            <div className="sm:col-span-3">
              <label htmlFor="logDate" className="block text-[11px] font-semibold text-slate-600 mb-1">
                날짜
              </label>
              <input
                id="logDate"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="logTime" className="block text-[11px] font-semibold text-slate-600 mb-1">
                시간
              </label>
              <input
                id="logTime"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="logOrg" className="block text-[11px] font-semibold text-slate-600 mb-1">
                업체명 / 발신번호
              </label>
              <input
                id="logOrg"
                type="text"
                required
                maxLength={80}
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                placeholder="예: OO카드 / 02-0000-0000"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
              />
            </div>
            <div className="sm:col-span-4">
              <label
                htmlFor="logContent"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                요구 내용
              </label>
              <div className="flex gap-2">
                <input
                  id="logContent"
                  type="text"
                  required
                  maxLength={300}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="예: 채권 양도 동의·입금 요청"
                  className="w-full min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-600"
                />
                <button
                  type="submit"
                  className="shrink-0 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  추가
                </button>
              </div>
            </div>
          </form>

          <div className="mt-4 space-y-2">
            {contactLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center text-xs text-slate-400">
                아직 기록된 연락 내역이 없습니다. 위 양식에 입력하면 안전하게 저장됩니다.
              </div>
            ) : (
              contactLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs sm:text-sm"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{log.org}</span>
                      <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        {log.date} {log.time}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{log.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    aria-label="기록 삭제"
                    className="shrink-0 text-xs text-slate-400 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    삭제
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* JSON Backup / Restore */}
        <div className="mt-7 pt-6 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">데이터 백업 및 복원 (JSON)</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                체크리스트·연락 기록·채무 목록·진행 상태·작성 메모를 파일로 저장하거나 다른 기기에서
                불러올 수 있습니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                JSON 백업 저장
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                백업 파일 복원
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>

          {!isOfflineFile && (
            <div className="mt-3 rounded-xl bg-blue-50/60 border border-blue-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  오프라인 HTML 가이드 저장 (ZIP)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  압축을 풀고 HTML 파일을 더블클릭하면 인터넷 서버 없이도 주요 진단·계산기·체크리스트
                  기능을 브라우저에서 바로 열어 사용할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={onDownloadHtmlZip}
                className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer"
              >
                <FileArchive className="w-3.5 h-3.5" aria-hidden="true" />
                HTML ZIP 다운로드
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
