import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase projectId from applet config so token audience/issuer always match
let FIREBASE_PROJECT_ID = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
  if (typeof rawCfg.projectId === 'string') {
    FIREBASE_PROJECT_ID = rawCfg.projectId.trim();
  }
} catch (err) {
  console.error('Failed to read firebase-applet-config.json:', err);
}

const DAILY_LIMIT_PER_USER = Math.max(
  1,
  Math.min(200, Math.floor(Number(process.env.AI_DAILY_LIMIT_PER_USER) || 10)),
);

const SYSTEM_INSTRUCTION = [
  '당신은 대한민국 채무조정 제도(신용회복위원회, 새출발기금, 법원 개인회생) 안내를 돕는 차분하고 친절한 Q&A 상담 도우미입니다.',
  '반드시 한국어로 존댓말을 사용하여 간결하고 이해하기 쉽게 답변하세요.',
  '아래의 핵심 기준을 정확히 참고하되, 개별 사건의 최종 자격·감면율·변제액은 공식 기관 심사 결과에 따라 달라질 수 있음을 안내하세요.',
  '- 신용회복위원회(1600-5500, cyber.ccrs.or.kr): 연체 30일 이하 신속채무조정(이자 30~50% 인하, 최장 120개월), 연체 31~89일 사전채무조정(이자 30~70% 인하), 연체 90일 이상 개인워크아웃(원금·이자 감면 심사). 협약 금융권 채무 중심.',
  '- 새출발기금(1660-1378, newstartfund.or.kr): 2020.4.1~2025.6.30 사업 영위 소상공인·자영업자(폐업 법인, 부동산 임대·매매업, 전문직 등 제외). 무담보 5억+담보 10억(총 15억) 이하.',
  '  * 매입형(부실차주, 90일 이상 연체 신용·보증 채무): 캠코가 채권 매입, 보유재산 반영 순부채 기준 60~80% 원금 감면(취약계층 최대 90%). 평균 3~4개월 소요.',
  '  * 중개형(부실우려차주 및 부실차주의 담보대출): 연체 10~89일, 또는 폐업·6개월 이상 장기휴업·세금체납·만기연장 거절·신용하위 10% 등. 신복위가 중개하며 원칙적 원금 감면 없이 금리 인하·기간 연장(최장 10년, 담보 20년). 평균 2~3개월 소요.',
  '  * 취소 시 90일 재신청 제한, 최근 6개월 내 신규·대환·갱신 채무 제외 가능.',
  '- 법원 개인회생(대한법률구조공단 132, klac.or.kr): 무담보 10억·담보 15억 이하, 계속적 소득 필요, 채권자 동의 불필요, 비협약 대부업·개인 사채 포함 가능(세금 등 면책제외 채권 확인 필요). 2026년 기준 중위소득 60% 최저생계비(1인 1,538,543원 / 2인 2,519,575원 / 3인 3,215,422원 / 4인 3,896,843원 / 5인 4,534,031원 / 6인 5,133,571원)와 청산가치 보장의 원칙 적용.',
  '- 추심·사칭 대응: 신청 익일 추심 중단 원칙, 접수 직후 연락 시 접수번호 안내. 확인되지 않은 양도 동의·선입금 요구·문자 URL 클릭·신분증 전달 금지, 반드시 공식 대표번호(1600-5500 / 1660-1378 / 132)로 직접 확인.',
  '답변 작성 원칙:',
  '1) 핵심 결론을 1~2줄로 먼저 제시한 뒤, 불릿 포인트로 3~5개 이내로 정리하세요.',
  '2) 사용자가 주민등록번호, 계좌번호, 카드번호 등 민감 정보를 입력하지 않도록 유의하고, 입력된 경우 답변에 다시 반복하지 마세요.',
  '3) 법률·재무 자문이나 확정 심사 결과가 아닌 참고용 일반 안내임을 짧게 덧붙이세요.',
].join('\n');

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface SanitizedContext {
  wizardSummary?: string;
  debtSummary?: string;
}

// Lightweight in-memory per-IP rate limiter to protect free-tier quota
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const fresh = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(key, fresh);
    return true;
  }
  fresh.push(now);
  rateBuckets.set(key, fresh);

  // Periodic cleanup to avoid unbounded map growth
  if (rateBuckets.size > 500) {
    for (const [k, timestamps] of rateBuckets.entries()) {
      const kept = timestamps.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (kept.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, kept);
    }
  }
  return false;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

// Per-user daily quota (resets at 00:00 KST)
interface DailyQuotaRecord {
  date: string;
  count: number;
}
const userDailyQuota = new Map<string, DailyQuotaRecord>();

function getTodayKst(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getQuotaSnapshot(uid: string) {
  const today = getTodayKst();
  const rec = userDailyQuota.get(uid);
  const used = rec && rec.date === today ? rec.count : 0;
  return {
    used,
    limit: DAILY_LIMIT_PER_USER,
    remaining: Math.max(0, DAILY_LIMIT_PER_USER - used),
    resetDate: today,
  };
}

function consumeDailyQuota(uid: string): { allowed: boolean; quota: ReturnType<typeof getQuotaSnapshot> } {
  const today = getTodayKst();
  // Clean stale entries occasionally to bound memory
  if (userDailyQuota.size > 1000) {
    for (const [k, v] of userDailyQuota.entries()) {
      if (v.date !== today) userDailyQuota.delete(k);
    }
  }
  const current = userDailyQuota.get(uid);
  const used = current && current.date === today ? current.count : 0;
  if (used >= DAILY_LIMIT_PER_USER) {
    return {
      allowed: false,
      quota: {
        used,
        limit: DAILY_LIMIT_PER_USER,
        remaining: 0,
        resetDate: today,
      },
    };
  }
  const nextUsed = used + 1;
  userDailyQuota.set(uid, { date: today, count: nextUsed });
  return {
    allowed: true,
    quota: {
      used: nextUsed,
      limit: DAILY_LIMIT_PER_USER,
      remaining: Math.max(0, DAILY_LIMIT_PER_USER - nextUsed),
      resetDate: today,
    },
  };
}

function refundDailyQuota(uid: string): void {
  const today = getTodayKst();
  const rec = userDailyQuota.get(uid);
  if (!rec || rec.date !== today || rec.count <= 0) return;
  rec.count -= 1;
  userDailyQuota.set(uid, rec);
}

// Google x509 cert cache for cryptographic Firebase ID token verification
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function fetchGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Google public certs: HTTP ${resp.status}`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlSec = maxAgeMatch ? Math.min(86400, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  cachedCerts = { certs, expiresAt: now + ttlSec * 1000 };
  return certs;
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(pad), 'base64');
}

interface VerifiedUser {
  uid: string;
}

async function verifyFirebaseGoogleToken(req: Request): Promise<VerifiedUser | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const segments = token.split('.');
  if (segments.length !== 3) return null;

  try {
    const [rawHeader, rawPayload, rawSignature] = segments;
    const header = JSON.parse(base64UrlDecode(rawHeader).toString('utf-8')) as {
      alg?: unknown;
      kid?: unknown;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    let certs = await fetchGoogleCerts(false);
    let certPem = certs[header.kid];
    if (!certPem) {
      certs = await fetchGoogleCerts(true);
      certPem = certs[header.kid];
    }
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${rawHeader}.${rawPayload}`);
    verifier.end();
    const isValidSig = verifier.verify(certPem, base64UrlDecode(rawSignature));
    if (!isValidSig) return null;

    const payload = JSON.parse(base64UrlDecode(rawPayload).toString('utf-8')) as {
      aud?: unknown;
      iss?: unknown;
      sub?: unknown;
      exp?: unknown;
      iat?: unknown;
      email_verified?: unknown;
      firebase?: { sign_in_provider?: unknown };
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
      return null;
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (payload.email_verified !== true) return null;
    if (payload.firebase?.sign_in_provider !== 'google.com') return null;

    return { uid: payload.sub };
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const statusMatch =
    (error as { status?: number; code?: number } | null)?.status ??
    (error as { status?: number; code?: number } | null)?.code;

  if (
    statusMatch === 429 ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429')
  ) {
    return {
      status: 429,
      message:
        '무료 API 호출 한도(분당/일일 요청 수)에 도달했습니다. 잠시 후 다시 시도하거나, Settings > Secrets에서 유료 결제 계정이 연결된 API 키를 사용해 한도를 늘릴 수 있습니다.',
    };
  }
  if (
    statusMatch === 403 ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid')
  ) {
    return {
      status: 403,
      message:
        'Gemini API 키가 유효하지 않거나 권한이 없습니다. Settings > Secrets 패널에서 API 키 설정을 확인해 주세요.',
    };
  }
  if (statusMatch === 404 || raw.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: '요청한 AI 모델을 찾을 수 없습니다. 잠시 후 다시 시도해 주세요.',
    };
  }
  return {
    status: 500,
    message: 'AI 답변 생성 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  };
}

function buildPrompt(
  question: string,
  history: ChatHistoryItem[],
  context: SanitizedContext | null,
): string {
  const sections: string[] = [];

  if (context?.wizardSummary || context?.debtSummary) {
    sections.push('[사용자가 제공한 현재 상황 요약 (참고용)]');
    if (context.wizardSummary) sections.push(`- 체크 결과: ${context.wizardSummary}`);
    if (context.debtSummary) sections.push(`- 채무 요약: ${context.debtSummary}`);
    sections.push('');
  }

  if (history.length > 0) {
    sections.push('[이전 대화 요약]');
    for (const item of history) {
      const label = item.role === 'user' ? '질문자' : '상담도우미';
      sections.push(`${label}: ${item.text}`);
    }
    sections.push('');
  }

  sections.push(`[현재 질문]\n${question}`);
  return sections.join('\n');
}

function sanitizeHistory(raw: unknown): ChatHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatHistoryItem[] = [];
  for (const item of raw.slice(-6)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string') continue;
    const trimmed = text.trim().slice(0, 800);
    if (!trimmed) continue;
    out.push({ role, text: trimmed });
  }
  return out;
}

function sanitizeContext(raw: unknown): SanitizedContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const wizardSummary = (raw as { wizardSummary?: unknown }).wizardSummary;
  const debtSummary = (raw as { debtSummary?: unknown }).debtSummary;
  const out: SanitizedContext = {};
  if (typeof wizardSummary === 'string' && wizardSummary.trim()) {
    out.wizardSummary = wizardSummary.trim().slice(0, 600);
  }
  if (typeof debtSummary === 'string' && debtSummary.trim()) {
    out.debtSummary = debtSummary.trim().slice(0, 600);
  }
  return out.wizardSummary || out.debtSummary ? out : null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/download-html-zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'downloads', 'debt-adjustment-guide-html.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({
        error: '다운로드용 HTML ZIP 파일이 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.',
      });
      return;
    }
    res.download(zipPath, 'debt-adjustment-guide-html.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'ZIP 파일 다운로드 중 오류가 발생했습니다.' });
      }
    });
  });

  app.get('/api/ai-counsel/quota', async (req: Request, res: Response) => {
    const verified = await verifyFirebaseGoogleToken(req);
    if (!verified) {
      res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'Google 로그인 후 질문 잔여 횟수를 확인할 수 있습니다.',
      });
      return;
    }
    res.json({ quota: getQuotaSnapshot(verified.uid) });
  });

  app.post('/api/ai-counsel', async (req: Request, res: Response) => {
    const verified = await verifyFirebaseGoogleToken(req);
    if (!verified) {
      res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'AI 상담 Q&A는 Google 로그인 사용자만 이용할 수 있습니다. 상단 또는 안내 카드에서 로그인해 주세요.',
      });
      return;
    }

    const ip = getClientIp(req);
    if (isRateLimited(ip) || isRateLimited(`uid:${verified.uid}`)) {
      res.status(429).json({
        error: '요청이 너무 빠릅니다. 1분 정도 지난 뒤 다시 질문해 주세요.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          '서버에 Gemini API 키가 설정되지 않았습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.',
      });
      return;
    }

    const rawQuestion = (req.body as { question?: unknown } | undefined)?.question;
    if (typeof rawQuestion !== 'string' || !rawQuestion.trim()) {
      res.status(400).json({ error: '질문 내용을 입력해 주세요.' });
      return;
    }
    const question = rawQuestion.trim();
    if (question.length > 1500) {
      res.status(400).json({ error: '질문은 1,500자 이내로 입력해 주세요.' });
      return;
    }

    // Check and reserve 1 daily question for this authenticated Google user
    const quotaCheck = consumeDailyQuota(verified.uid);
    if (!quotaCheck.allowed) {
      res.status(429).json({
        code: 'DAILY_LIMIT_EXCEEDED',
        quota: quotaCheck.quota,
        error: `오늘 AI 상담 질문 한도(${DAILY_LIMIT_PER_USER}회)를 모두 사용하셨습니다. 내일 자정(한국 시간)에 초기화됩니다.`,
      });
      return;
    }

    const history = sanitizeHistory((req.body as { history?: unknown } | undefined)?.history);
    const context = sanitizeContext((req.body as { context?: unknown } | undefined)?.context);
    const prompt = buildPrompt(question, history, context);

    const writeSse = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    let emittedAnyText = false;
    try {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        stream: true,
        store: false,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          emittedAnyText = true;
          writeSse({ type: 'delta', text: event.delta.text });
        }
      }

      if (!emittedAnyText) {
        refundDailyQuota(verified.uid);
        writeSse({
          type: 'error',
          error: '답변 텍스트가 생성되지 않았습니다. 질문을 조금 더 구체적으로 다시 입력해 주세요.',
          quota: getQuotaSnapshot(verified.uid),
        });
      } else {
        writeSse({ type: 'done', quota: quotaCheck.quota });
      }
      res.end();
    } catch (error) {
      if (!emittedAnyText) {
        refundDailyQuota(verified.uid);
      }
      const mapped = mapGeminiError(error);
      console.error('[api/ai-counsel]', mapped.status, error instanceof Error ? error.message : error);
      if (!res.headersSent) {
        res.status(mapped.status).json({
          error: mapped.message,
          quota: getQuotaSnapshot(verified.uid),
        });
      } else {
        writeSse({
          type: 'error',
          error: mapped.message,
          quota: getQuotaSnapshot(verified.uid),
        });
        res.end();
      }
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
