import { build as esbuild } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { build as viteBuild } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const TMP_DIR = path.resolve(ROOT_DIR, 'tmp_offline_dist');
const OUT_DIR = path.resolve(ROOT_DIR, 'downloads');
const HTML_FILENAME = '채무조정_한눈에_가이드.html';
const README_FILENAME = 'README_사용방법.txt';
const ZIP_PATH = path.join(OUT_DIR, 'debt-adjustment-guide-html.zip');

function readMetaFromIndexHtml() {
  const indexPath = path.join(ROOT_DIR, 'index.html');
  const html = fs.readFileSync(indexPath, 'utf-8');
  const titleMatch = /<title>([^<]*)<\/title>/i.exec(html);
  const descMatch = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html);
  return {
    title: titleMatch?.[1] ?? '채무조정 한눈에 가이드 — 신용회복위원회 · 새출발기금',
    description:
      descMatch?.[1] ??
      '신용회복위원회와 새출발기금의 대상, 비교, 진행 절차, 연락 대응 및 체크리스트를 한곳에서 확인하는 공식 정보 기반 가이드입니다.',
  };
}

function escapeInlineScript(jsCode) {
  return jsCode.replace(/<\/script/gi, '<\\/script');
}

function escapeInlineStyle(cssCode) {
  return cssCode.replace(/<\/style/gi, '<\\/style');
}

function buildReadmeText() {
  return [
    '================================================',
    '  채무조정 한눈에 가이드 (오프라인 HTML 패키지)',
    '================================================',
    '',
    '1. 실행 방법',
    `   - 같은 폴더의 "${HTML_FILENAME}" 파일을 더블클릭하면`,
    '     별도 프로그램 설치 없이 Chrome / Edge / Safari 등 브라우저에서 바로 열립니다.',
    '',
    '2. 오프라인에서 바로 사용할 수 있는 기능',
    '   - 내 상황 체크 (새출발기금 매입형 · 중개형 세분화 자가진단 포함)',
    '   - 3자 제도 비교 (신용회복위원회 · 새출발기금 · 개인회생)',
    '   - 개인회생 자격 자가진단 (2026년 기준 중위소득 60% · 면책률 계산)',
    '   - 진행 절차 인터랙티브 스텝퍼',
    '   - 내 채무 목록 관리 및 예상 월 상환금 계산기',
    '   - 오해와 대응 (전화 대응 멘트 · 사칭 문자 자가진단 · FAQ)',
    '   - 경험자 후기 & 팁 (내 작성 메모 로컬 저장)',
    '   - 실전 체크리스트, 연락 기록장, 상담용 한 장 요약 인쇄/PDF, JSON 백업/복원',
    '',
    '3. 데이터 저장 안내',
    '   - 체크리스트, 채무 목록, 연락 기록, 진단 결과 등은 사용하시는 브라우저의',
    '     로컬 저장소(localStorage)에 자동 저장됩니다.',
    '   - 다른 기기나 브라우저로 옮길 때는 [실전 체크리스트 > JSON 백업 저장/복원]을 이용해 주세요.',
    '',
    '4. 온라인 웹 버전 전용 기능',
    '   - 실시간 AI 상담 Q&A, Google 계정 동기화, 공개 후기 공유 기능은',
    '     보안 및 API 연동 구조상 웹 서버(온라인 배포 버전)에서만 동작합니다.',
    '',
    '5. 공식 확인처 안내',
    '   - 신용회복위원회: 1600-5500 (cyber.ccrs.or.kr)',
    '   - 새출발기금: 1660-1378 (newstartfund.or.kr)',
    '   - 대한법률구조공단(개인회생 무료상담): 국번없이 132 (klac.or.kr)',
    '',
    '※ 본 파일은 참고용 일반 정보 안내 자료이며, 최종 자격 및 감면율은',
    '  반드시 공식 기관 상담 및 심사 결과를 통해 확인하시기 바랍니다.',
    '',
  ].join('\n');
}

async function main() {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log('[1/4] Vite로 프론트엔드 번들 빌드 중...');
  await viteBuild({
    configFile: false,
    root: ROOT_DIR,
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': ROOT_DIR,
      },
    },
    build: {
      outDir: TMP_DIR,
      emptyOutDir: true,
      assetsInlineLimit: 100_000_000,
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          manualChunks: undefined,
        },
      },
    },
    logLevel: 'warn',
  });

  const assetsDir = path.join(TMP_DIR, 'assets');
  const assetFiles = fs.readdirSync(assetsDir);
  const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));
  const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));

  if (jsFiles.length === 0) {
    throw new Error('빌드된 JS 파일을 찾을 수 없습니다.');
  }

  console.log('[2/4] 단일 파일 IIFE 스크립트로 변환 중...');
  const combinedCss = cssFiles
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf-8'))
    .join('\n');

  // If Vite emitted a single ESM chunk, convert to classic IIFE so file:// works everywhere
  const builtIndex = fs.readFileSync(path.join(TMP_DIR, 'index.html'), 'utf-8');
  const entryScriptMatch = /<script[^>]*type="module"[^>]*src="\.\/assets\/([^"]+)"/i.exec(
    builtIndex,
  );
  const entryJsFile = entryScriptMatch ? entryScriptMatch[1] : jsFiles[0];
  const entryJsPath = path.join(assetsDir, entryJsFile);

  const iifePath = path.join(TMP_DIR, 'bundle.iife.js');
  await esbuild({
    entryPoints: [entryJsPath],
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2020'],
    platform: 'browser',
    outfile: iifePath,
    define: {
      'import.meta.url': '"http://localhost/"',
    },
    logLevel: 'warning',
  });

  const iifeCode = fs.readFileSync(iifePath, 'utf-8');
  const meta = readMetaFromIndexHtml();

  console.log('[3/4] 단일 실행 HTML 파일 생성 중...');
  const faviconPath = path.join(ROOT_DIR, 'public', 'favicon.svg');
  const faviconLink = fs.existsSync(faviconPath)
    ? `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${fs
        .readFileSync(faviconPath)
        .toString('base64')}" />`
    : '';
  const standaloneHtml = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${faviconLink}
    <title>${meta.title}</title>
    <meta name="description" content="${meta.description}" />
    <meta property="og:title" content="${meta.title}" />
    <meta property="og:description" content="${meta.description}" />
    <meta property="og:type" content="website" />
    <style>${escapeInlineStyle(combinedCss)}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>${escapeInlineScript(iifeCode)}</script>
  </body>
</html>
`;

  const htmlOutPath = path.join(TMP_DIR, HTML_FILENAME);
  const readmeOutPath = path.join(TMP_DIR, README_FILENAME);
  fs.writeFileSync(htmlOutPath, standaloneHtml, 'utf-8');
  fs.writeFileSync(readmeOutPath, buildReadmeText(), 'utf-8');

  console.log('[4/4] ZIP 압축 파일 생성 중...');
  if (fs.existsSync(ZIP_PATH)) {
    fs.unlinkSync(ZIP_PATH);
  }

  const pyScript = `
import zipfile, sys
zip_path, html_path, html_name, readme_path, readme_name = sys.argv[1:6]
with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    zf.write(html_path, arcname=html_name)
    zf.write(readme_path, arcname=readme_name)
`;
  execFileSync('python3', ['-c', pyScript, ZIP_PATH, htmlOutPath, HTML_FILENAME, readmeOutPath, README_FILENAME]);

  const stat = fs.statSync(ZIP_PATH);
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.log(
    `완료: ${path.relative(ROOT_DIR, ZIP_PATH)} (${(stat.size / 1024).toFixed(1)} KB)`,
  );
}

main().catch((err) => {
  console.error('HTML ZIP 빌드 실패:', err);
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  process.exit(1);
});
