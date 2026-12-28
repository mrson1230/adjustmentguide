import { type User } from 'firebase/auth';
import {
  AlertCircle,
  Calculator,
  CheckSquare,
  Cloud,
  ExternalLink,
  FileArchive,
  GitCompareArrows,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Phone,
  Printer,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AiCounselTab } from './components/AiCounselTab';
import { CalculatorTab } from './components/CalculatorTab';
import { ChecklistTab } from './components/ChecklistTab';
import { CompareTab } from './components/CompareTab';
import { ConsultationSummaryModal } from './components/ConsultationSummaryModal';
import { FaqTab } from './components/FaqTab';
import { RehabTab } from './components/RehabTab';
import { ReviewsTab } from './components/ReviewsTab';
import { TimelineTab } from './components/TimelineTab';
import { WizardTab } from './components/WizardTab';
import {
  CONTACT_CHECKLIST_ITEMS,
  DOC_CHECKLIST_ITEMS,
  EMPTY_NSF_DETAIL,
  type CalculatorSnapshot,
  type ContactLog,
  type DebtItem,
  type FontScale,
  type NsfDetailState,
  type SharedReviewItem,
  type TabId,
  type TimelineOrg,
  type UserReviewEntry,
  type WizardState,
} from './data/guideData';
import {
  addUserContactLog,
  createSharedReview,
  deleteSharedReview,
  fetchSharedReviews,
  fetchUserContactLogs,
  fetchUserDebts,
  fetchUserWorkspace,
  makeSafeId,
  pushLocalBatchToCloud,
  removeUserContactLog,
  removeUserDebt,
  saveUserWorkspace,
  signInWithGoogle,
  signOutUser,
  subscribeToAuth,
  upsertUserDebt,
} from './firebase';

const STORAGE_KEY_CHECKS = 'debtGuide_checks_v1';
const STORAGE_KEY_LOGS = 'debtGuide_logs_v1';
const STORAGE_KEY_USER_REVIEWS = 'debtGuide_userReviews_v1';
const STORAGE_KEY_TIMELINE = 'debtGuide_timelineProgress_v1';
const STORAGE_KEY_DEBTS = 'debtGuide_debts_v1';
const STORAGE_KEY_WIZARD = 'debtGuide_wizard_v1';
const STORAGE_KEY_NSF_DETAIL = 'debtGuide_nsfDetail_v1';
const STORAGE_KEY_FONT_SCALE = 'debtGuide_fontScale_v1';

const ALL_CHECKLIST_IDS = [...DOC_CHECKLIST_ITEMS, ...CONTACT_CHECKLIST_ITEMS].map(
  (item) => item.id,
);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or sandbox restrictions silently
  }
}

const NAV_TABS: { id: TabId; label: string }[] = [
  { id: 'wizard', label: '내 상황 체크' },
  { id: 'ai', label: 'AI 상담 Q&A' },
  { id: 'compare', label: '제도 비교' },
  { id: 'rehab', label: '개인회생 진단' },
  { id: 'timeline', label: '진행 절차' },
  { id: 'calculator', label: '상환금 계산기' },
  { id: 'faq', label: '오해와 대응' },
  { id: 'reviews', label: '경험자 후기 & 팁' },
  { id: 'checklist', label: '실전 체크리스트' },
];

type ResetScope = {
  checks: boolean;
  logs: boolean;
  timeline: boolean;
  debts: boolean;
  reviews: boolean;
  wizard: boolean;
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('wizard');
  const [timelineOrg, setTimelineOrg] = useState<TimelineOrg>('ccrs');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const [fontScale, setFontScale] = useState<FontScale>(() =>
    readStorage<FontScale>(STORAGE_KEY_FONT_SCALE, 'normal'),
  );

  const [wizardState, setWizardState] = useState<WizardState>(() =>
    readStorage<WizardState>(STORAGE_KEY_WIZARD, {
      business: null,
      delinquency: null,
      debtType: null,
    }),
  );
  const [nsfDetail, setNsfDetail] = useState<NsfDetailState>(() =>
    readStorage<NsfDetailState>(STORAGE_KEY_NSF_DETAIL, EMPTY_NSF_DETAIL),
  );
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() =>
    readStorage<Record<string, boolean>>(STORAGE_KEY_CHECKS, {}),
  );
  const [contactLogs, setContactLogs] = useState<ContactLog[]>(() =>
    readStorage<ContactLog[]>(STORAGE_KEY_LOGS, []),
  );
  const [debts, setDebts] = useState<DebtItem[]>(() =>
    readStorage<DebtItem[]>(STORAGE_KEY_DEBTS, []),
  );
  const [userReviews, setUserReviews] = useState<UserReviewEntry[]>(() =>
    readStorage<UserReviewEntry[]>(STORAGE_KEY_USER_REVIEWS, []),
  );
  const [timelineProgress, setTimelineProgress] = useState<
    Record<TimelineOrg, Record<string, boolean>>
  >(() =>
    readStorage<Record<TimelineOrg, Record<string, boolean>>>(STORAGE_KEY_TIMELINE, {
      ccrs: {},
      nsf: {},
    }),
  );
  const [calculatorSnapshot, setCalculatorSnapshot] = useState<CalculatorSnapshot | null>(null);

  // Firebase Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [sharedReviews, setSharedReviews] = useState<SharedReviewItem[]>([]);
  const [sharedLoading, setSharedLoading] = useState(false);
  const workspaceLoadedForUidRef = useRef<string | null>(null);
  const workspaceSaveTimerRef = useRef<number | null>(null);

  // Reset Modal State
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetScope, setResetScope] = useState<ResetScope>({
    checks: true,
    logs: true,
    timeline: true,
    debts: true,
    reviews: true,
    wizard: true,
  });

  // Toast
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    setToastVisible(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    writeStorage(STORAGE_KEY_FONT_SCALE, fontScale);
  }, [fontScale]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (workspaceSaveTimerRef.current !== null) window.clearTimeout(workspaceSaveTimerRef.current);
    };
  }, []);

  // Load public shared reviews once on mount
  const loadSharedReviews = useCallback(async () => {
    setSharedLoading(true);
    try {
      const list = await fetchSharedReviews();
      setSharedReviews(list);
    } catch {
      // Keep UI calm if offline or rules not ready
    } finally {
      setSharedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSharedReviews();
  }, [loadSharedReviews]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        workspaceLoadedForUidRef.current = null;
      }
    });
    return unsub;
  }, []);

  // Pull cloud data once upon sign-in
  useEffect(() => {
    if (!authReady || !user) return;
    if (workspaceLoadedForUidRef.current === user.uid) return;
    workspaceLoadedForUidRef.current = user.uid;

    const uid = user.uid;
    let cancelled = false;
    (async () => {
      setSyncing(true);
      try {
        const [cloudWorkspace, cloudDebts, cloudLogs] = await Promise.all([
          fetchUserWorkspace(uid),
          fetchUserDebts(uid),
          fetchUserContactLogs(uid),
        ]);
        if (cancelled) return;

        if (cloudWorkspace) {
          setCheckedMap(cloudWorkspace.checkedMap);
          setTimelineProgress(cloudWorkspace.timelineProgress);
          setWizardState(cloudWorkspace.wizardState);
          setFontScale(cloudWorkspace.fontScale);
          writeStorage(STORAGE_KEY_CHECKS, cloudWorkspace.checkedMap);
          writeStorage(STORAGE_KEY_TIMELINE, cloudWorkspace.timelineProgress);
          writeStorage(STORAGE_KEY_WIZARD, cloudWorkspace.wizardState);
          writeStorage(STORAGE_KEY_FONT_SCALE, cloudWorkspace.fontScale);
        }

        if (cloudDebts.length > 0) {
          setDebts(cloudDebts);
          writeStorage(STORAGE_KEY_DEBTS, cloudDebts);
        }

        if (cloudLogs.length > 0) {
          setContactLogs(cloudLogs);
          writeStorage(STORAGE_KEY_LOGS, cloudLogs);
        }

        // First-time sign-in with local data & empty cloud: upload local snapshot once
        if (!cloudWorkspace && cloudDebts.length === 0 && cloudLogs.length === 0) {
          await pushLocalBatchToCloud(
            uid,
            {
              checkedMap: readStorage(STORAGE_KEY_CHECKS, {}),
              timelineProgress: readStorage(STORAGE_KEY_TIMELINE, { ccrs: {}, nsf: {} }),
              wizardState: readStorage(STORAGE_KEY_WIZARD, {
                business: null,
                delinquency: null,
                debtType: null,
              }),
              fontScale: readStorage(STORAGE_KEY_FONT_SCALE, 'normal'),
            },
            readStorage(STORAGE_KEY_DEBTS, []),
            readStorage(STORAGE_KEY_LOGS, []),
          );
          if (!cancelled) showToast('현재 기기 데이터를 클라우드에 동기화했습니다.');
        } else if (!cancelled) {
          showToast('계정 데이터를 불러왔습니다.');
        }
      } catch {
        if (!cancelled) showToast('클라우드 동기화 중 오류가 발생했습니다.');
      } finally {
        if (!cancelled) setSyncing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, showToast]);

  // Debounced workspace save when signed in
  const scheduleWorkspaceSave = useCallback(
    (next: {
      checkedMap: Record<string, boolean>;
      timelineProgress: Record<TimelineOrg, Record<string, boolean>>;
      wizardState: WizardState;
      fontScale: FontScale;
    }) => {
      if (!user || !user.emailVerified) return;
      if (workspaceSaveTimerRef.current !== null) {
        window.clearTimeout(workspaceSaveTimerRef.current);
      }
      workspaceSaveTimerRef.current = window.setTimeout(() => {
        void saveUserWorkspace(user.uid, next).catch(() => {
          // Error already logged cleanly inside handleFirestoreError
        });
      }, 1000);
    },
    [user],
  );

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      showToast('로그인을 취소했거나 실패했습니다.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      showToast('로그아웃되었습니다. 이 기기에 저장된 내용은 유지됩니다.');
    } catch {
      showToast('로그아웃 중 오류가 발생했습니다.');
    }
  };

  const fallbackCopy = useCallback(
    (text: string, successMsg: string) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch {
        showToast('복사에 실패했습니다. 직접 선택해 주세요.');
      }
      document.body.removeChild(ta);
    },
    [showToast],
  );

  const copyText = useCallback(
    (text: string, successMsg?: string) => {
      const msg = successMsg ?? `${text} 복사되었습니다.`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast(msg),
          () => fallbackCopy(text, msg),
        );
      } else {
        fallbackCopy(text, msg);
      }
    },
    [fallbackCopy, showToast],
  );

  const handleCopyPhone = useCallback(
    (phone: string) => {
      copyText(phone, `대표번호 ${phone} 복사되었습니다.`);
    },
    [copyText],
  );

  const switchTab = useCallback((tabId: TabId) => {
    setActiveTab(tabId);
    setMobileMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleFontScale = () => {
    setFontScale((prev) => {
      const next: FontScale = prev === 'normal' ? 'large' : 'normal';
      scheduleWorkspaceSave({ checkedMap, timelineProgress, wizardState, fontScale: next });
      showToast(next === 'large' ? '큰 글씨 모드가 켜졌습니다.' : '기본 글씨 크기로 전환했습니다.');
      return next;
    });
  };

  const handleWizardChange = (next: WizardState) => {
    setWizardState(next);
    writeStorage(STORAGE_KEY_WIZARD, next);
    scheduleWorkspaceSave({ checkedMap, timelineProgress, wizardState: next, fontScale });
  };

  const handleNsfDetailChange = (next: NsfDetailState) => {
    setNsfDetail(next);
    writeStorage(STORAGE_KEY_NSF_DETAIL, next);
  };

  const handleResetWizard = () => {
    const empty: WizardState = { business: null, delinquency: null, debtType: null };
    handleWizardChange(empty);
    handleNsfDetailChange(EMPTY_NSF_DETAIL);
    showToast('선택 항목이 초기화되었습니다.');
  };

  const handleGoTimeline = (org: TimelineOrg) => {
    setTimelineOrg(org);
    switchTab('timeline');
  };

  const handleToggleCheck = (id: string, checked: boolean) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: checked };
      writeStorage(STORAGE_KEY_CHECKS, next);
      scheduleWorkspaceSave({ checkedMap: next, timelineProgress, wizardState, fontScale });
      return next;
    });
  };

  const handleAddDebt = (entry: Omit<DebtItem, 'id'>) => {
    const newDebt: DebtItem = {
      id: makeSafeId('debt'),
      ...entry,
    };
    setDebts((prev) => {
      const next = [newDebt, ...prev];
      writeStorage(STORAGE_KEY_DEBTS, next);
      return next;
    });
    if (user && user.emailVerified) {
      void upsertUserDebt(user.uid, newDebt, true).catch(() => {
        showToast('클라우드 저장 중 오류가 발생했습니다.');
      });
    }
    showToast('채무 내역이 추가되었습니다.');
  };

  const handleDeleteDebt = (id: string) => {
    setDebts((prev) => {
      const next = prev.filter((d) => d.id !== id);
      writeStorage(STORAGE_KEY_DEBTS, next);
      return next;
    });
    if (user && user.emailVerified) {
      void removeUserDebt(user.uid, id).catch(() => {
        showToast('클라우드 삭제 중 오류가 발생했습니다.');
      });
    }
    showToast('채무 내역이 삭제되었습니다.');
  };

  const handleAddLog = (entry: Omit<ContactLog, 'id'>) => {
    const newLog: ContactLog = {
      id: makeSafeId('log'),
      ...entry,
    };
    setContactLogs((prev) => {
      const next = [newLog, ...prev];
      writeStorage(STORAGE_KEY_LOGS, next);
      return next;
    });
    if (user && user.emailVerified) {
      void addUserContactLog(user.uid, newLog).catch(() => {
        showToast('클라우드 저장 중 오류가 발생했습니다.');
      });
    }
    showToast('연락 기록이 저장되었습니다.');
  };

  const handleDeleteLog = (id: string) => {
    setContactLogs((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeStorage(STORAGE_KEY_LOGS, next);
      return next;
    });
    if (user && user.emailVerified) {
      void removeUserContactLog(user.uid, id).catch(() => {
        showToast('클라우드 삭제 중 오류가 발생했습니다.');
      });
    }
    showToast('기록이 삭제되었습니다.');
  };

  const handleAddUserReview = async (
    entry: Omit<UserReviewEntry, 'id' | 'createdAt'>,
    sharePublicly: boolean,
  ) => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateLabel = `${yyyy}-${mm}-${dd}`;

    if (sharePublicly && user && user.emailVerified) {
      try {
        const created = await createSharedReview(user.uid, {
          category: entry.category,
          authorLabel: entry.author || '익명',
          title: entry.title,
          content: entry.content,
          tip: entry.tip || '',
          dateLabel,
        });
        setSharedReviews((prev) => [created, ...prev]);
        showToast('익명 공유 후기가 게시되었습니다.');
        return;
      } catch {
        showToast('공유 게시에 실패해 이 기기에만 저장합니다.');
      }
    }

    const newEntry: UserReviewEntry = {
      id: makeSafeId('rev'),
      createdAt: dateLabel,
      ...entry,
    };
    setUserReviews((prev) => {
      const next = [newEntry, ...prev];
      writeStorage(STORAGE_KEY_USER_REVIEWS, next);
      return next;
    });
    showToast('경험담·팁이 이 브라우저에 저장되었습니다.');
  };

  const handleDeleteUserReview = (id: string) => {
    setUserReviews((prev) => {
      const next = prev.filter((item) => item.id !== id);
      writeStorage(STORAGE_KEY_USER_REVIEWS, next);
      return next;
    });
    showToast('작성한 메모가 삭제되었습니다.');
  };

  const handleDeleteSharedReview = async (id: string) => {
    try {
      await deleteSharedReview(id);
      setSharedReviews((prev) => prev.filter((item) => item.id !== id));
      showToast('공유 후기가 삭제되었습니다.');
    } catch {
      showToast('공유 후기 삭제 중 오류가 발생했습니다.');
    }
  };

  const handleToggleTimelineStep = (org: TimelineOrg, stepNum: string) => {
    setTimelineProgress((prev) => {
      const currentOrgMap = prev[org] ?? {};
      const next = {
        ...prev,
        [org]: { ...currentOrgMap, [stepNum]: !currentOrgMap[stepNum] },
      };
      writeStorage(STORAGE_KEY_TIMELINE, next);
      scheduleWorkspaceSave({ checkedMap, timelineProgress: next, wizardState, fontScale });
      return next;
    });
  };

  const handleResetTimelineOrg = (org: TimelineOrg) => {
    setTimelineProgress((prev) => {
      const next = { ...prev, [org]: {} };
      writeStorage(STORAGE_KEY_TIMELINE, next);
      scheduleWorkspaceSave({ checkedMap, timelineProgress: next, wizardState, fontScale });
      return next;
    });
    showToast(
      `${org === 'ccrs' ? '신용회복위원회' : '새출발기금'} 진행 상태가 초기화되었습니다.`,
    );
  };

  const handleCopyLogs = () => {
    if (!contactLogs.length) {
      showToast('복사할 연락 기록이 없습니다.');
      return;
    }
    const text = contactLogs
      .map((l, i) => `${i + 1}. [${l.date} ${l.time}] ${l.org} — ${l.content}`)
      .join('\n');
    copyText(text, `연락 기록 ${contactLogs.length}건이 복사되었습니다.`);
  };

  const handleConfirmReset = () => {
    const nextChecks = resetScope.checks ? {} : checkedMap;
    const nextLogs = resetScope.logs ? [] : contactLogs;
    const nextTimeline = resetScope.timeline ? { ccrs: {}, nsf: {} } : timelineProgress;
    const nextDebts = resetScope.debts ? [] : debts;
    const nextReviews = resetScope.reviews ? [] : userReviews;
    const nextWizard = resetScope.wizard
      ? { business: null, delinquency: null, debtType: null }
      : wizardState;

    if (resetScope.checks) {
      setCheckedMap({});
      writeStorage(STORAGE_KEY_CHECKS, {});
    }
    if (resetScope.logs) {
      setContactLogs([]);
      writeStorage(STORAGE_KEY_LOGS, []);
    }
    if (resetScope.timeline) {
      setTimelineProgress({ ccrs: {}, nsf: {} });
      writeStorage(STORAGE_KEY_TIMELINE, { ccrs: {}, nsf: {} });
    }
    if (resetScope.debts) {
      setDebts([]);
      writeStorage(STORAGE_KEY_DEBTS, []);
    }
    if (resetScope.reviews) {
      setUserReviews([]);
      writeStorage(STORAGE_KEY_USER_REVIEWS, []);
    }
    if (resetScope.wizard) {
      setWizardState(nextWizard);
      writeStorage(STORAGE_KEY_WIZARD, nextWizard);
      setNsfDetail(EMPTY_NSF_DETAIL);
      writeStorage(STORAGE_KEY_NSF_DETAIL, EMPTY_NSF_DETAIL);
    }

    if (resetScope.checks || resetScope.timeline || resetScope.wizard) {
      scheduleWorkspaceSave({
        checkedMap: nextChecks,
        timelineProgress: nextTimeline,
        wizardState: nextWizard,
        fontScale,
      });
    }

    setIsResetModalOpen(false);
    showToast('선택한 로컬 데이터가 초기화되었습니다.');
  };

  const handleExportBackup = () => {
    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      checkedMap,
      contactLogs,
      debts,
      timelineProgress,
      userReviews,
      wizardState,
      nsfDetail,
      fontScale,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `debt-guide-backup-${today}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('JSON 백업 파일이 저장되었습니다.');
  };

  const isOfflineFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  const handleDownloadHtmlZip = () => {
    if (isOfflineFile) {
      showToast('이미 오프라인 HTML 파일로 열려 있습니다.');
      return;
    }
    const a = document.createElement('a');
    a.href = '/api/download-html-zip';
    a.download = 'debt-adjustment-guide-html.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('HTML 가이드 ZIP 다운로드를 시작했습니다.');
  };

  const handleImportBackup = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<{
        checkedMap: Record<string, boolean>;
        contactLogs: ContactLog[];
        debts: DebtItem[];
        timelineProgress: Record<TimelineOrg, Record<string, boolean>>;
        userReviews: UserReviewEntry[];
        wizardState: WizardState;
        nsfDetail: NsfDetailState;
        fontScale: FontScale;
      }>;
      if (!parsed || typeof parsed !== 'object') {
        showToast('올바른 백업 파일 형식이 아닙니다.');
        return;
      }

      const nextChecks =
        parsed.checkedMap && typeof parsed.checkedMap === 'object' ? parsed.checkedMap : checkedMap;
      const nextLogs = Array.isArray(parsed.contactLogs)
        ? parsed.contactLogs.slice(0, 100)
        : contactLogs;
      const nextDebts = Array.isArray(parsed.debts) ? parsed.debts.slice(0, 100) : debts;
      const nextTimeline =
        parsed.timelineProgress &&
        typeof parsed.timelineProgress === 'object' &&
        parsed.timelineProgress.ccrs &&
        parsed.timelineProgress.nsf
          ? parsed.timelineProgress
          : timelineProgress;
      const nextReviews = Array.isArray(parsed.userReviews)
        ? parsed.userReviews.slice(0, 100)
        : userReviews;
      const nextWizard =
        parsed.wizardState && typeof parsed.wizardState === 'object'
          ? parsed.wizardState
          : wizardState;
      const nextNsfDetail =
        parsed.nsfDetail && typeof parsed.nsfDetail === 'object'
          ? {
              collateral: parsed.nsfDetail.collateral ?? null,
              riskReason: parsed.nsfDetail.riskReason ?? null,
              assetLevel: parsed.nsfDetail.assetLevel ?? null,
              limitStatus: parsed.nsfDetail.limitStatus ?? null,
            }
          : nsfDetail;
      const nextFont: FontScale = parsed.fontScale === 'large' ? 'large' : 'normal';

      setCheckedMap(nextChecks);
      setContactLogs(nextLogs);
      setDebts(nextDebts);
      setTimelineProgress(nextTimeline);
      setUserReviews(nextReviews);
      setWizardState(nextWizard);
      setNsfDetail(nextNsfDetail);
      setFontScale(nextFont);

      writeStorage(STORAGE_KEY_CHECKS, nextChecks);
      writeStorage(STORAGE_KEY_LOGS, nextLogs);
      writeStorage(STORAGE_KEY_DEBTS, nextDebts);
      writeStorage(STORAGE_KEY_TIMELINE, nextTimeline);
      writeStorage(STORAGE_KEY_USER_REVIEWS, nextReviews);
      writeStorage(STORAGE_KEY_WIZARD, nextWizard);
      writeStorage(STORAGE_KEY_NSF_DETAIL, nextNsfDetail);
      writeStorage(STORAGE_KEY_FONT_SCALE, nextFont);

      if (user && user.emailVerified) {
        void pushLocalBatchToCloud(
          user.uid,
          {
            checkedMap: nextChecks,
            timelineProgress: nextTimeline,
            wizardState: nextWizard,
            fontScale: nextFont,
          },
          nextDebts,
          nextLogs,
        ).catch(() => {});
      }

      showToast('백업 데이터를 성공적으로 복원했습니다.');
    } catch {
      showToast('백업 파일을 읽는 데 실패했습니다.');
    }
  };

  const completedCount = ALL_CHECKLIST_IDS.filter((id) => Boolean(checkedMap[id])).length;
  const checklistPct =
    ALL_CHECKLIST_IDS.length > 0
      ? Math.round((completedCount / ALL_CHECKLIST_IDS.length) * 100)
      : 0;

  return (
    <div className="min-h-screen font-sans antialiased">
      {/* Main App Chrome (hidden on print) */}
      <div className="no-print">
        {/* Sticky Header */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-sm">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="flex items-center justify-between gap-2 py-3">
              <button
                type="button"
                onClick={() => switchTab('wizard')}
                className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer min-w-0"
              >
                <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-blue-700 to-teal-600 text-white shadow-sm shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                    채무조정 한눈에 가이드
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                    신용회복위원회 · 새출발기금 · 개인회생
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {/* Large Font Toggle */}
                <button
                  type="button"
                  onClick={handleToggleFontScale}
                  title="큰 글씨 모드 전환"
                  aria-label="큰 글씨 모드 전환"
                  className={`px-2 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    fontScale === 'large'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {fontScale === 'large' ? 'A+' : 'A'}
                </button>

                {/* Consultation Summary Print */}
                <button
                  type="button"
                  onClick={() => setSummaryOpen(true)}
                  title="상담용 한 장 요약 인쇄/PDF"
                  className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  상담 요약
                </button>

                {/* Firebase Sync Button */}
                {user ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title={`${user.displayName || '계정'} 로그아웃`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">{syncing ? '동기화 중...' : '동기화됨'}</span>
                    <LogOut className="w-3 h-3 opacity-70" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">Google 동기화</span>
                    <span className="sm:hidden">로그인</span>
                  </button>
                )}

                <div className="hidden lg:flex items-center gap-1.5 pl-1 border-l border-slate-200">
                  <button
                    type="button"
                    onClick={() => handleCopyPhone('1600-5500')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/70 transition-colors cursor-pointer"
                  >
                    <span>신복위</span>
                    <span className="font-bold tracking-wide">1600-5500</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone('1660-1378')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200/70 transition-colors cursor-pointer"
                  >
                    <span>새출발</span>
                    <span className="font-bold tracking-wide">1660-1378</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Desktop/Tablet Navigation Tabs */}
            <nav
              aria-label="주요 메뉴"
              className="hidden sm:flex items-center gap-1 overflow-x-auto no-scrollbar pb-2 -mx-1 px-1"
            >
              {NAV_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => switchTab(tab.id)}
                    className={`shrink-0 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      tab.id === 'checklist' ? 'inline-flex items-center gap-1.5' : ''
                    } ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === 'checklist' && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800">
                        {checklistPct}%
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-36 sm:pb-12 space-y-6">
          {/* Calm Intro Banner */}
          <section className="rounded-2xl bg-gradient-to-br from-blue-900 via-blue-800 to-teal-700 text-white p-5 sm:p-7 shadow-md relative overflow-hidden">
            <div className="relative z-10 max-w-3xl">
              <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium bg-white/15 px-3 py-1 rounded-full mb-3 text-blue-50">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                처음 접해도 헷갈리지 않는 공식 정보 기반 안내
              </p>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight leading-snug">
                복잡한 채무조정 제도,
                <br className="sm:hidden" /> 내 상황에 맞춰 차분하게 확인하세요.
              </h1>
              <p className="mt-2.5 text-sm sm:text-[15px] text-blue-50/90 leading-relaxed">
                신용회복위원회·새출발기금·개인회생 비교부터 내 채무 목록 관리, 월 상환금 계산,
                전화 대응 멘트, 상담용 한 장 요약 PDF 출력까지 한곳에서 정리할 수 있습니다.
              </p>
            </div>
            <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-teal-400/15 blur-2xl pointer-events-none" />
            <div className="absolute right-12 -top-10 w-40 h-40 rounded-full bg-blue-300/15 blur-2xl pointer-events-none" />
          </section>

          {/* Active Tab Content */}
          {activeTab === 'wizard' && (
            <WizardTab
              wizardState={wizardState}
              nsfDetail={nsfDetail}
              onChange={handleWizardChange}
              onChangeNsfDetail={handleNsfDetailChange}
              onReset={handleResetWizard}
              onCopyPhone={handleCopyPhone}
              onCopyText={copyText}
              onShowToast={showToast}
              onGoTimeline={handleGoTimeline}
              onGoRehab={() => switchTab('rehab')}
            />
          )}
          {activeTab === 'ai' && (
            <AiCounselTab
              user={user}
              onRequestSignIn={() => void handleSignIn()}
              wizardState={wizardState}
              nsfDetail={nsfDetail}
              debts={debts}
              onCopyPhone={handleCopyPhone}
              onCopyText={copyText}
            />
          )}
          {activeTab === 'compare' && <CompareTab onCopyPhone={handleCopyPhone} />}
          {activeTab === 'rehab' && (
            <RehabTab
              debts={debts}
              onCopyPhone={handleCopyPhone}
              onCopyText={copyText}
            />
          )}
          {activeTab === 'timeline' && (
            <TimelineTab
              org={timelineOrg}
              onChangeOrg={setTimelineOrg}
              completedMap={timelineProgress}
              onToggleStepComplete={handleToggleTimelineStep}
              onResetOrgProgress={handleResetTimelineOrg}
            />
          )}
          {activeTab === 'calculator' && (
            <CalculatorTab
              debts={debts}
              onAddDebt={handleAddDebt}
              onDeleteDebt={handleDeleteDebt}
              onCopyText={copyText}
              onSnapshotChange={setCalculatorSnapshot}
            />
          )}
          {activeTab === 'faq' && (
            <FaqTab onCopyPhone={handleCopyPhone} onCopyText={copyText} />
          )}
          {activeTab === 'reviews' && (
            <ReviewsTab
              userReviews={userReviews}
              sharedReviews={sharedReviews}
              sharedLoading={sharedLoading}
              currentUid={user?.uid ?? null}
              onRefreshShared={() => void loadSharedReviews()}
              onRequestSignIn={() => void handleSignIn()}
              onAddUserReview={handleAddUserReview}
              onDeleteUserReview={handleDeleteUserReview}
              onDeleteSharedReview={(id) => void handleDeleteSharedReview(id)}
            />
          )}
          {activeTab === 'checklist' && (
            <ChecklistTab
              checkedMap={checkedMap}
              contactLogs={contactLogs}
              onToggleCheck={handleToggleCheck}
              onAddLog={handleAddLog}
              onDeleteLog={handleDeleteLog}
              onCopyLogs={handleCopyLogs}
              onOpenResetModal={() => setIsResetModalOpen(true)}
              onOpenSummary={() => setSummaryOpen(true)}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onDownloadHtmlZip={handleDownloadHtmlZip}
            />
          )}

          {/* Official Links Card */}
          <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 sm:p-6">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 mb-3.5">
              공식 확인처 바로가기
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-teal-700">소상공인 · 자영업자</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">새출발기금</div>
                  <div className="text-xs text-slate-600 mt-1">
                    대표번호: <strong className="text-teal-800">1660-1378</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://www.newstartfund.or.kr/Contents/Prod.do"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
                  >
                    공식 사이트
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone('1660-1378')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-teal-200 text-teal-800 hover:bg-teal-50 text-xs font-semibold cursor-pointer"
                  >
                    번호 복사
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-blue-700">개인 채무조정</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">신용회복위원회</div>
                  <div className="text-xs text-slate-600 mt-1">
                    대표번호: <strong className="text-blue-800">1600-5500</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://cyber.ccrs.or.kr"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                  >
                    사이버 상담부
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone('1600-5500')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-blue-200 text-blue-800 hover:bg-blue-50 text-xs font-semibold cursor-pointer"
                  >
                    번호 복사
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-indigo-700">개인회생 무료상담</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">대한법률구조공단</div>
                  <div className="text-xs text-slate-600 mt-1">
                    대표번호: <strong className="text-indigo-800">국번없이 132</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="https://www.klac.or.kr"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors"
                  >
                    공식 사이트
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone('132')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 hover:bg-indigo-50 text-xs font-semibold cursor-pointer"
                  >
                    번호 복사
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Disclaimer Footer */}
          <footer className="pb-4 pt-1 text-center sm:text-left">
            <div className="rounded-xl bg-slate-100/90 border border-slate-200 p-4 text-[11px] sm:text-xs text-slate-500 leading-relaxed space-y-1">
              <p className="font-semibold text-slate-600">안내 및 면책 고지</p>
              <p>
                본 가이드는 신용회복위원회·새출발기금·개인회생의 공개된 기준을 바탕으로 작성된{' '}
                <strong>참고용 일반 정보</strong>이며, 개별 사건에 대한 법률·재무 자문이나 공식
                심사 결과를 대신하지 않습니다.
              </p>
              <p>
                최종 자격, 원금 감면율 및 상환 조건은 반드시 공식 콜센터(1600-5500 / 1660-1378 /
                132) 또는 관련 전문가와 직접 상담하시기 바랍니다.
              </p>
            </div>
          </footer>
        </main>

        {/* Mobile Fixed Bottom Dock (Quick Call Strip + Bottom Nav Bar) */}
        <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
          {/* Quick Call Strip */}
          <div className="grid grid-cols-2 gap-2 px-3 py-1.5 bg-slate-50 border-b border-slate-200/70">
            <a
              href="tel:1600-5500"
              className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold active:bg-blue-700"
            >
              <Phone className="w-3 h-3" aria-hidden="true" />
              신복위 1600-5500
            </a>
            <a
              href="tel:1660-1378"
              className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-teal-600 text-white text-[11px] font-bold active:bg-teal-700"
            >
              <Phone className="w-3 h-3" aria-hidden="true" />
              새출발 1660-1378
            </a>
          </div>

          {/* 5-slot Bottom Navigation */}
          <nav aria-label="모바일 하단 메뉴" className="grid grid-cols-5 h-14">
            <button
              type="button"
              onClick={() => switchTab('wizard')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                activeTab === 'wizard' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <CheckSquare className="w-5 h-5" aria-hidden="true" />
              체크
            </button>
            <button
              type="button"
              onClick={() => switchTab('compare')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                activeTab === 'compare' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <GitCompareArrows className="w-5 h-5" aria-hidden="true" />
              비교
            </button>
            <button
              type="button"
              onClick={() => switchTab('timeline')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                activeTab === 'timeline' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <ListChecks className="w-5 h-5" aria-hidden="true" />
              절차
            </button>
            <button
              type="button"
              onClick={() => switchTab('calculator')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                activeTab === 'calculator' ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Calculator className="w-5 h-5" aria-hidden="true" />
              계산기
            </button>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                  ['ai', 'rehab', 'faq', 'reviews', 'checklist'].includes(activeTab)
                    ? 'text-blue-700'
                    : 'text-slate-500'
                }`}
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
                더보기
              </button>
            </nav>
          </div>

          {/* Mobile More Drawer Sheet */}
          {mobileMoreOpen && (
            <div
              className="sm:hidden fixed inset-0 z-50 flex items-end bg-slate-900/45 backdrop-blur-[2px]"
              onClick={() => setMobileMoreOpen(false)}
            >
              <div
                className="w-full bg-white rounded-t-2xl p-5 space-y-3 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-sm font-bold text-slate-900">더보기 메뉴</span>
                  <button
                    type="button"
                    onClick={() => setMobileMoreOpen(false)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    aria-label="닫기"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => switchTab('ai')}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-50 to-teal-50 hover:from-indigo-100 hover:to-teal-100 text-sm font-semibold text-indigo-900 border border-indigo-200/70"
                  >
                    <span>AI 채무조정 상담 Q&amp;A (실시간)</span>
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('rehab')}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-sm font-semibold text-indigo-900"
                  >
                    <span>개인회생 자격 자가진단 · 면책률</span>
                  </button>
                <button
                  type="button"
                  onClick={() => switchTab('faq')}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800"
                >
                  <span>오해와 대응 · 대응 멘트 · 사칭 진단</span>
                  <MessageSquareText className="w-4 h-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('reviews')}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800"
                >
                  <span>경험자 후기 &amp; 팁</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('checklist')}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800"
                >
                  <span>실전 체크리스트 · 연락 기록장</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800">
                    {checklistPct}%
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setSummaryOpen(true);
                  }}
                  className="flex items-center justify-between px-4 py-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-sm font-semibold text-blue-800"
                >
                  <span>상담용 한 장 요약 인쇄/PDF</span>
                  <Printer className="w-4 h-4" />
                </button>
                {!isOfflineFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      handleDownloadHtmlZip();
                    }}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 border border-slate-200/80"
                  >
                    <span>오프라인 HTML(ZIP) 다운로드</span>
                    <FileArchive className="w-4 h-4 text-blue-700" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Unified Reset Confirmation Modal */}
        {isResetModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resetModalTitle"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsResetModalOpen(false);
            }}
          >
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-5 sm:p-6">
              <h3 id="resetModalTitle" className="text-base font-bold text-slate-900">
                초기화할 항목을 선택하세요
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                선택한 로컬 데이터가 삭제됩니다. 공개 공유한 후기는 삭제되지 않습니다.
              </p>
              <div className="mt-4 space-y-2 text-xs sm:text-sm text-slate-700">
                {(
                  [
                    ['checks', `실전 체크리스트 (${completedCount}개 완료)`],
                    ['logs', `연락 기록장 (${contactLogs.length}건)`],
                    ['timeline', '진행 절차 스텝퍼 완료 상태'],
                    ['debts', `내 채무 목록 (${debts.length}건)`],
                    ['reviews', `내 작성 메모 (${userReviews.length}건)`],
                    ['wizard', '내 상황 체크 선택값'],
                  ] as [keyof ResetScope, string][]
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={resetScope[key]}
                      onChange={(e) =>
                        setResetScope((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-red-600 focus:ring-red-500 w-4 h-4"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer"
                >
                  선택 항목 초기화
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        <div
          className={`fixed bottom-28 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-2.5 rounded-full shadow-lg transition-all duration-200 whitespace-nowrap ${
            toastVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          {toastMsg}
        </div>
      </div>

      {/* Printable One-Sheet Consultation Summary Modal */}
      <ConsultationSummaryModal
        isOpen={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        wizardState={wizardState}
        nsfDetail={nsfDetail}
        debts={debts}
        calculatorSnapshot={calculatorSnapshot}
        timelineProgress={timelineProgress}
        checkedMap={checkedMap}
        contactLogs={contactLogs}
        onCopyText={copyText}
      />
    </div>
  );
}
