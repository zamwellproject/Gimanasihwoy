// ==========================================
// KONFIGURASI KEAMANAN, API & STORAGE
// ==========================================
const APP_PASSWORD_HASH = "yangbuatbaikbener26";
const SESSION_AUTH_KEY = "wgs_session_unlocked";
const CHAT_HISTORY_KEY = "wgs_chat_history_v1";
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const VALID_GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-pro-preview"
];

// State Global
let currentImageBase64 = null;
let currentImageMimeType = null;
let pipWindow = null;
let chatHistory = [];
let isPopupWebModeActive = false;
let isAssistantMinimized = false;
let isFallbackWebFullscreen = false;

// Inisialisasi saat halaman dimuat
document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  migrasiModelLama();
  cekStatusKunci();
  muatPengaturan();
  muatRiwayatChat();
  setupPasteImageListener(document);
  setupWebFullscreenListeners();
  sinkronTombolMinimizeDock();
  sinkronTombolFullLayarWeb();
});

function getDoc() {
  return pipWindow ? pipWindow.document : document;
}

function getWin() {
  return pipWindow || window;
}

function refreshIcons(targetDoc = getDoc()) {
  if (targetDoc && targetDoc.defaultView && targetDoc.defaultView.lucide) {
    targetDoc.defaultView.lucide.createIcons();
  } else if (typeof lucide !== 'undefined') {
    lucide.createIcons();
  }
}

function migrasiModelLama() {
  const saved = localStorage.getItem('wgs_gemini_model');
  if (saved && !VALID_GEMINI_MODELS.includes(saved)) {
    localStorage.setItem('wgs_gemini_model', DEFAULT_GEMINI_MODEL);
  }
}

// ==========================================
// 0. GERBANG PASSWORD & FULL LAYAR SELURUH WEB
// ==========================================
function cekStatusKunci() {
  const isUnlocked = sessionStorage.getItem(SESSION_AUTH_KEY) === 'true';
  const authGate = document.getElementById('auth-gate');
  const appContainer = document.getElementById('app-container');
  const fsShell = document.getElementById('fullscreen-soal-shell');

  if (!authGate || !appContainer) return;

  if (isUnlocked) {
    authGate.classList.add('hidden');
    if (isPopupWebModeActive && fsShell) {
      fsShell.classList.remove('hidden');
      appContainer.classList.add('hidden');
    } else {
      appContainer.classList.remove('hidden');
      if (fsShell) fsShell.classList.add('hidden');
    }
    sinkronTombolFullLayarWeb();
    refreshIcons(document);
  } else {
    authGate.classList.remove('hidden');
    appContainer.classList.add('hidden');
    if (fsShell) fsShell.classList.add('hidden');
    const pwInput = document.getElementById('gate-password-input');
    if (pwInput) pwInput.focus();
  }
}

function verifikasiPassword(event) {
  event.preventDefault();
  const pwInput = document.getElementById('gate-password-input');
  const errMsg = document.getElementById('gate-error-msg');
  if (!pwInput || !errMsg) return;

  const nilai = pwInput.value.trim();

  if (nilai === APP_PASSWORD_HASH) {
    sessionStorage.setItem(SESSION_AUTH_KEY, 'true');
    errMsg.classList.add('hidden');
    pwInput.value = '';
    cekStatusKunci();
  } else {
    errMsg.classList.remove('hidden');
    pwInput.value = '';
    pwInput.focus();
  }
}

function kunciAplikasi() {
  sessionStorage.removeItem(SESSION_AUTH_KEY);
  tutupModePopUpFull();
  cekStatusKunci();
}

function isWebSedangFullScreen() {
  const nativeFs = document.fullscreenElement || document.webkitFullscreenElement;
  return Boolean(nativeFs) || isFallbackWebFullscreen;
}

function terapkanLayoutFullLayar(active) {
  const appContainer = document.getElementById('app-container');
  if (!appContainer) return;

  if (active) {
    document.body.classList.remove('p-2', 'sm:p-4');
    document.body.classList.add('p-0');
    appContainer.classList.remove('max-w-6xl', 'rounded-2xl', 'h-[92vh]', 'sm:h-[88vh]', 'border');
    appContainer.classList.add('w-screen', 'h-screen', 'max-w-none', 'rounded-none', 'border-0');
  } else {
    document.body.classList.add('p-2', 'sm:p-4');
    document.body.classList.remove('p-0');
    appContainer.classList.add('max-w-6xl', 'rounded-2xl', 'h-[92vh]', 'sm:h-[88vh]', 'border');
    appContainer.classList.remove('w-screen', 'h-screen', 'max-w-none', 'rounded-none', 'border-0');
  }
}

function sinkronTombolFullLayarWeb() {
  const active = isWebSedangFullScreen();
  terapkanLayoutFullLayar(active);

  const pairs = [
    { iconId: 'web-fullscreen-icon', labelId: 'web-fullscreen-label' },
    { iconId: 'fs-shell-fullscreen-icon', labelId: 'fs-shell-fullscreen-label' }
  ];

  pairs.forEach(({ iconId, labelId }) => {
    const iconEl = document.getElementById(iconId);
    const labelEl = document.getElementById(labelId);
    if (iconEl) {
      iconEl.setAttribute('data-lucide', active ? 'minimize' : 'maximize');
    }
    if (labelEl) {
      labelEl.textContent = active ? 'Keluar Full' : 'Full Layar';
    }
  });

  refreshIcons(document);
}

async function toggleFullLayarWeb() {
  const rootEl = document.documentElement;
  const nativeFs = document.fullscreenElement || document.webkitFullscreenElement;

  if (nativeFs || isFallbackWebFullscreen) {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (_) {
      // Abaikan jika browser membatasi exitFullscreen
    }
    isFallbackWebFullscreen = false;
    sinkronTombolFullLayarWeb();
    return;
  }

  try {
    if (rootEl.requestFullscreen) {
      await rootEl.requestFullscreen();
    } else if (rootEl.webkitRequestFullscreen) {
      rootEl.webkitRequestFullscreen();
    } else {
      isFallbackWebFullscreen = true;
    }
  } catch (_) {
    // Fallback ekspansi penuh 100vw x 100vh di Safari iPadOS
    isFallbackWebFullscreen = true;
  }

  sinkronTombolFullLayarWeb();
}

function setupWebFullscreenListeners() {
  const handler = () => {
    const nativeFs = document.fullscreenElement || document.webkitFullscreenElement;
    if (!nativeFs && isFallbackWebFullscreen) {
      isFallbackWebFullscreen = false;
    }
    sinkronTombolFullLayarWeb();
  };
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
}

// ==========================================
// 1. MANAJEMEN TAB & PENGATURAN (BYOK)
// ==========================================
function switchTab(tabName) {
  const doc = getDoc();
  const panels = ['ai', 'calc', 'translate', 'settings'];
  panels.forEach(p => {
    const el = doc.getElementById(`panel-${p}`);
    if (el) el.classList.add('hidden');
  });

  const activePanel = doc.getElementById(`panel-${tabName}`);
  if (activePanel) activePanel.classList.remove('hidden');

  ['ai', 'calc', 'translate'].forEach(btn => {
    const b = doc.getElementById(`tab-btn-${btn}`);
    if (!b) return;
    if (btn === tabName) {
      b.classList.add('bg-slate-800', 'text-white');
      b.classList.remove('text-slate-400');
    } else {
      b.classList.remove('bg-slate-800', 'text-white');
      b.classList.add('text-slate-400');
    }
  });
}

function muatPengaturan() {
  const doc = getDoc();
  const savedKey = localStorage.getItem('wgs_gemini_api_key') || '';
  const savedModel = localStorage.getItem('wgs_gemini_model') || DEFAULT_GEMINI_MODEL;

  const keyInput = doc.getElementById('api-key-input');
  const modelSelect = doc.getElementById('model-select');
  if (keyInput) keyInput.value = savedKey;
  if (modelSelect) modelSelect.value = VALID_GEMINI_MODELS.includes(savedModel) ? savedModel : DEFAULT_GEMINI_MODEL;

  updateStatusBadge(Boolean(savedKey));
}

function simpanPengaturan() {
  const doc = getDoc();
  const keyInput = doc.getElementById('api-key-input');
  const modelSelect = doc.getElementById('model-select');
  if (!keyInput || !modelSelect) return;

  const nilaiKey = keyInput.value.trim();
  const nilaiModel = modelSelect.value || DEFAULT_GEMINI_MODEL;

  if (!nilaiKey) {
    alert('Masukkan Gemini API Key terlebih dahulu.');
    return;
  }

  localStorage.setItem('wgs_gemini_api_key', nilaiKey);
  localStorage.setItem('wgs_gemini_model', nilaiModel);
  updateStatusBadge(true);
  switchTab('ai');
}

function hapusApiKey() {
  const doc = getDoc();
  localStorage.removeItem('wgs_gemini_api_key');
  const keyInput = doc.getElementById('api-key-input');
  if (keyInput) keyInput.value = '';
  updateStatusBadge(false);
}

function toggleShowApiKey() {
  const input = getDoc().getElementById('api-key-input');
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
}

function updateStatusBadge(isReady) {
  const doc = getDoc();
  const dot = doc.getElementById('status-dot');
  const text = doc.getElementById('status-text');
  if (!dot || !text) return;

  if (isReady) {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400';
    text.textContent = 'Gemini Siap';
  } else {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-500';
    text.textContent = 'API Key belum diatur';
  }
}

// ==========================================
// 2. MODE SPLIT WEB SOAL & MODE POP-UP FULL SCREEN
//    + TOMBOL MELAYANG & MINIMIZE DI UJUNG KANAN ATAS
// ==========================================
function normalisasiUrl(rawUrl) {
  let url = (rawUrl || '').trim();
  if (!url) return '';
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  return url;
}

function toggleSplitWebSoal() {
  const splitPanel = document.getElementById('split-web-panel');
  const assistantPanel = document.getElementById('assistant-main-panel');
  if (!splitPanel || !assistantPanel) return;

  const isHidden = splitPanel.classList.contains('hidden');

  if (isHidden) {
    splitPanel.classList.remove('hidden');
    assistantPanel.classList.remove('mx-auto');
  } else {
    splitPanel.classList.add('hidden');
    assistantPanel.classList.add('mx-auto');
  }
}

function muatUrlSoal() {
  const input = document.getElementById('soal-url-input');
  const iframe = document.getElementById('soal-iframe');
  const emptyState = document.getElementById('iframe-empty-state');
  if (!input || !iframe) return;

  const url = normalisasiUrl(input.value);
  if (!url) return;

  input.value = url;
  iframe.src = url;
  if (emptyState) emptyState.classList.add('hidden');

  const fsInput = document.getElementById('fs-soal-url-input');
  if (fsInput) fsInput.value = url;
}

function muatUrlWebSoalFull() {
  const input = document.getElementById('fs-soal-url-input');
  const iframe = document.getElementById('fs-soal-iframe');
  const emptyState = document.getElementById('fs-soal-empty');
  if (!input || !iframe) return;

  const url = normalisasiUrl(input.value);
  if (!url) return;

  input.value = url;
  iframe.src = url;
  if (emptyState) emptyState.classList.add('hidden');
}

function bukaWebSoalTabBaru() {
  const input = document.getElementById('fs-soal-url-input');
  const iframe = document.getElementById('fs-soal-iframe');
  const targetUrl = normalisasiUrl(input ? input.value : '') || (iframe && iframe.src !== 'about:blank' ? iframe.src : '');
  if (!targetUrl) {
    alert('Masukkan URL web soal terlebih dahulu.');
    return;
  }
  window.open(targetUrl, '_blank', 'noopener,noreferrer');
}

function sinkronTombolMinimizeDock() {
  const minBtn = document.getElementById('btn-dock-minimize');
  const drawer = document.getElementById('safari-floating-drawer');
  const hasOpenPanel = Boolean(pipWindow && !pipWindow.closed) || Boolean(drawer && !drawer.classList.contains('hidden'));
  if (!minBtn) return;

  minBtn.classList.toggle('opacity-40', !hasOpenPanel && !isAssistantMinimized);
  minBtn.title = isAssistantMinimized
    ? 'Tampilkan Kembali Panel Asisten'
    : 'Minimize Panel Asisten';
}

function minimizeAsistenDock() {
  const drawer = document.getElementById('safari-floating-drawer');
  const isDrawerOpen = Boolean(drawer && !drawer.classList.contains('hidden'));
  const isPipOpen = Boolean(pipWindow && !pipWindow.closed);

  if (!isDrawerOpen && !isPipOpen) {
    if (isAssistantMinimized) {
      bukaAsistenDariDock('ai');
    }
    return;
  }

  isAssistantMinimized = true;

  if (isDrawerOpen && drawer) {
    drawer.classList.add('hidden');
  }

  if (isPipOpen) {
    try {
      pipWindow.close();
    } catch (_) {
      // Abaikan
    }
    kembalikanPanelAsistenKeUtama();
  }

  sinkronTombolMinimizeDock();
}

function aktifkanModePopUpWebSoal() {
  const appContainer = document.getElementById('app-container');
  const fsShell = document.getElementById('fullscreen-soal-shell');
  if (!appContainer || !fsShell) return;

  isPopupWebModeActive = true;
  isAssistantMinimized = false;
  appContainer.classList.add('hidden');
  fsShell.classList.remove('hidden');

  const splitInput = document.getElementById('soal-url-input');
  const fsInput = document.getElementById('fs-soal-url-input');
  if (splitInput && splitInput.value.trim() && fsInput && !fsInput.value.trim()) {
    fsInput.value = splitInput.value.trim();
    muatUrlWebSoalFull();
  } else if (fsInput && !fsInput.value.trim()) {
    fsInput.focus();
  }

  sinkronTombolMinimizeDock();
  sinkronTombolFullLayarWeb();
}

async function bukaAsistenDariDock(targetTab = 'ai') {
  if (!isPopupWebModeActive) {
    aktifkanModePopUpWebSoal();
  }

  isAssistantMinimized = false;

  if (pipWindow && !pipWindow.closed) {
    switchTab(targetTab);
    pipWindow.focus();
    sinkronTombolMinimizeDock();
    return;
  }

  if ('documentPictureInPicture' in window) {
    try {
      pipWindow = await window.documentPictureInPicture.requestWindow({
        width: 410,
        height: 620,
      });

      salinStylesKePiP(pipWindow);
      pipWindow.document.body.className = 'bg-slate-950 text-slate-100 m-0 p-0 overflow-hidden';

      const assistantPanel = document.getElementById('assistant-main-panel');
      if (assistantPanel) {
        assistantPanel.classList.remove('md:max-w-md', 'mx-auto');
        assistantPanel.classList.add('w-full', 'h-screen');
        pipWindow.document.body.append(assistantPanel);
      }

      switchTab(targetTab);
      setupPasteImageListener(pipWindow.document);
      refreshIcons(pipWindow.document);
      sinkronTombolMinimizeDock();

      pipWindow.addEventListener('pagehide', () => {
        kembalikanPanelAsistenKeUtama();
        sinkronTombolMinimizeDock();
      });
      return;
    } catch (err) {
      console.warn('PiP tidak tersedia, beralih ke drawer kanan atas:', err);
      pipWindow = null;
    }
  }

  bukaSafariFloatingDrawer(targetTab);
}

function salinStylesKePiP(targetPip) {
  [...document.styleSheets].forEach((styleSheet) => {
    try {
      const cssRules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
      const style = targetPip.document.createElement('style');
      style.textContent = cssRules;
      targetPip.document.head.appendChild(style);
    } catch (e) {
      if (styleSheet.href) {
        const link = targetPip.document.createElement('link');
        link.rel = 'stylesheet';
        link.href = styleSheet.href;
        targetPip.document.head.appendChild(link);
      }
    }
  });

  document.querySelectorAll('style').forEach(s => {
    targetPip.document.head.appendChild(s.cloneNode(true));
  });
}

function bukaSafariFloatingDrawer(targetTab = 'ai') {
  const drawer = document.getElementById('safari-floating-drawer');
  const slot = document.getElementById('safari-drawer-slot');
  const assistantPanel = document.getElementById('assistant-main-panel');
  if (!drawer || !slot || !assistantPanel) return;

  isAssistantMinimized = false;
  assistantPanel.classList.remove('md:max-w-md', 'mx-auto');
  assistantPanel.classList.add('w-full', 'h-full');
  slot.appendChild(assistantPanel);
  drawer.classList.remove('hidden');

  switchTab(targetTab);
  sinkronTombolMinimizeDock();
  refreshIcons(document);
}

function tutupSafariFloatingDrawer() {
  const drawer = document.getElementById('safari-floating-drawer');
  if (drawer) drawer.classList.add('hidden');
  isAssistantMinimized = true;
  sinkronTombolMinimizeDock();
}

function kembalikanPanelAsistenKeUtama() {
  const assistantPanel = (pipWindow && !pipWindow.closed && pipWindow.document.getElementById('assistant-main-panel'))
    || document.getElementById('assistant-main-panel');
  const workspaceGrid = document.getElementById('workspace-grid');

  if (assistantPanel && workspaceGrid) {
    assistantPanel.classList.add('md:max-w-md', 'mx-auto');
    assistantPanel.classList.remove('w-full', 'h-screen', 'h-full');
    workspaceGrid.appendChild(assistantPanel);
  }
  pipWindow = null;
}

function tutupModePopUpFull() {
  const drawer = document.getElementById('safari-floating-drawer');
  if (drawer) drawer.classList.add('hidden');

  if (pipWindow && !pipWindow.closed) {
    try {
      pipWindow.close();
    } catch (_) {
      // Abaikan
    }
  }
  kembalikanPanelAsistenKeUtama();

  isPopupWebModeActive = false;
  isAssistantMinimized = false;
  const fsShell = document.getElementById('fullscreen-soal-shell');
  const appContainer = document.getElementById('app-container');
  if (fsShell) fsShell.classList.add('hidden');
  if (appContainer && sessionStorage.getItem(SESSION_AUTH_KEY) === 'true') {
    appContainer.classList.remove('hidden');
  }
  sinkronTombolMinimizeDock();
  sinkronTombolFullLayarWeb();
}

// ==========================================
// 3. UPLOAD & PASTE GAMBAR SOAL
// ==========================================
function handleImageUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (file) prosesFileGambar(file);
}

function setupPasteImageListener(targetDoc = document) {
  if (!targetDoc || targetDoc._wgsPasteBound) return;
  targetDoc._wgsPasteBound = true;

  targetDoc.addEventListener('paste', (event) => {
    const clipboard = event.clipboardData || (event.originalEvent && event.originalEvent.clipboardData);
    if (!clipboard || !clipboard.items) return;

    for (const item of clipboard.items) {
      if (item.type && item.type.indexOf('image') !== -1) {
        const file = item.getAsFile();
        if (file) prosesFileGambar(file);
        break;
      }
    }
  });
}

function prosesFileGambar(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    currentImageBase64 = dataUrl.split(',')[1];
    currentImageMimeType = file.type;

    const doc = getDoc();
    const previewBox = doc.getElementById('image-preview-box');
    const previewThumb = doc.getElementById('image-preview-thumb');
    if (previewThumb) previewThumb.src = dataUrl;
    if (previewBox) previewBox.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function hapusGambar() {
  const doc = getDoc();
  currentImageBase64 = null;
  currentImageMimeType = null;
  const previewBox = doc.getElementById('image-preview-box');
  const fileInput = doc.getElementById('file-input');
  if (previewBox) previewBox.classList.add('hidden');
  if (fileInput) fileInput.value = '';
}

// ==========================================
// 4. RIWAYAT CHAT TERSIMPAN (LOCALSTORAGE)
// ==========================================
function muatRiwayatChat() {
  try {
    const saved = localStorage.getItem(CHAT_HISTORY_KEY);
    chatHistory = saved ? JSON.parse(saved) : [];
  } catch (e) {
    chatHistory = [];
  }

  const container = getDoc().getElementById('chat-messages');
  if (!container) return;
  container.innerHTML = '';

  if (chatHistory.length === 0) {
    tampilkanBannerSelamatDatang();
    return;
  }

  chatHistory.forEach(item => {
    renderBubbleDOM(item.sender, item.text, item.imageUrl || null);
  });
}

function simpanRiwayatChat() {
  try {
    const trimmed = chatHistory.slice(-40);
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(trimmed));
  } catch (e) {
    const textOnly = chatHistory.slice(-40).map(m => ({
      sender: m.sender,
      text: m.text,
      imageUrl: null
    }));
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(textOnly));
  }
}

function tampilkanBannerSelamatDatang() {
  const container = getDoc().getElementById('chat-messages');
  if (!container) return;
  container.innerHTML = `
    <div class="bg-slate-800/70 border border-slate-700/60 rounded-xl p-3 text-xs text-slate-300 leading-relaxed">
      <p class="font-semibold text-indigo-400 mb-1">Halo! Lagi stuck soal apa?</p>
      <p>Ketik soalmu, tempel teks, atau <strong>upload / paste screenshot soal</strong>. Riwayat chat otomatis tersimpan di perangkat ini.</p>
    </div>
  `;
}

// ==========================================
// 5. KONEKSI KE GEMINI API TERBARU (CLIENT-SIDE)
// ==========================================
async function panggilGeminiAPI({ apiKey, model, systemInstruction, contents }) {
  const selectedModel = VALID_GEMINI_MODELS.includes(model) ? model : DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent`;

  const payload = { contents };
  if (systemInstruction) {
    payload.systemInstruction = {
      parts: [{ text: systemInstruction }]
    };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = data.error?.message || `HTTP ${response.status}: Terjadi kesalahan saat menghubungi Gemini API.`;
    throw new Error(errMsg);
  }

  const parts = data.candidates?.[0]?.content?.parts || [];
  const replyText = parts.map(p => p.text || '').join('').trim();
  return replyText || 'Tidak ada jawaban dari AI.';
}

function handlePromptKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    kirimPertanyaan();
  }
}

function autoResizeTextarea(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 96) + 'px';
}

async function kirimPertanyaan() {
  const apiKey = localStorage.getItem('wgs_gemini_api_key');
  if (!apiKey) {
    alert('Atur Gemini API Key kamu terlebih dahulu di ikon Pengaturan (kanan atas).');
    switchTab('settings');
    return;
  }

  const doc = getDoc();
  const promptEl = doc.getElementById('prompt-input');
  if (!promptEl) return;

  const userText = promptEl.value.trim();
  if (!userText && !currentImageBase64) return;

  const modeEl = doc.getElementById('mode-jawaban');
  const mode = modeEl ? modeEl.value : 'langkah';

  let systemInstruction = 'Kamu adalah tutor belajar yang cerdas, suportif, dan menjelaskan dengan bahasa Indonesia yang jelas. Gunakan format LaTeX ($...$ atau $$...$$) untuk semua rumus matematika.';
  if (mode === 'cepat') {
    systemInstruction += ' Berikan jawaban akhir yang langsung pada intinya, singkat, padat, dan akurat.';
  } else if (mode === 'konsep') {
    systemInstruction += ' Fokus jelaskan konsep dasar dan logika di balik soal agar siswa benar-benar paham.';
  } else {
    systemInstruction += ' Jelaskan langkah demi langkah secara terstruktur dan mudah diikuti.';
  }

  const displayUserText = userText || '(Mengirim gambar soal)';
  const displayImageUrl = currentImageBase64 ? `data:${currentImageMimeType};base64,${currentImageBase64}` : null;

  tambahBubbleChat('user', displayUserText, displayImageUrl);

  const recentContext = chatHistory.slice(-6, -1).map(m => ({
    role: m.sender === 'user' ? 'user' : 'model',
    parts: [{ text: m.text }]
  }));

  const currentParts = [];
  if (userText) {
    currentParts.push({ text: userText });
  } else {
    currentParts.push({ text: 'Tolong bantu selesaikan dan jelaskan soal pada gambar ini.' });
  }

  if (currentImageBase64) {
    currentParts.push({
      inlineData: {
        mimeType: currentImageMimeType,
        data: currentImageBase64
      }
    });
  }

  const contentsPayload = [
    ...recentContext,
    { role: 'user', parts: currentParts }
  ];

  promptEl.value = '';
  autoResizeTextarea(promptEl);
  hapusGambar();

  const loadingId = tambahBubbleLoading();
  const btnSend = doc.getElementById('btn-send');
  if (btnSend) btnSend.disabled = true;

  try {
    const model = localStorage.getItem('wgs_gemini_model') || DEFAULT_GEMINI_MODEL;
    const replyText = await panggilGeminiAPI({
      apiKey,
      model,
      systemInstruction,
      contents: contentsPayload
    });
    hapusBubbleLoading(loadingId);
    tambahBubbleChat('ai', replyText);
  } catch (error) {
    hapusBubbleLoading(loadingId);
    tambahBubbleChat('ai', `⚠️ **Error:** ${error.message}`);
  } finally {
    if (btnSend) btnSend.disabled = false;
  }
}

function tambahBubbleChat(sender, text, imageUrl = null) {
  chatHistory.push({ sender, text, imageUrl, timestamp: Date.now() });
  simpanRiwayatChat();
  renderBubbleDOM(sender, text, imageUrl);
}

function renderBubbleDOM(sender, text, imageUrl = null) {
  const doc = getDoc();
  const win = getWin();
  const container = doc.getElementById('chat-messages');
  if (!container) return;

  const wrapper = doc.createElement('div');
  wrapper.className = sender === 'user' ? 'flex justify-end' : 'flex justify-start';

  const bubble = doc.createElement('div');
  if (sender === 'user') {
    bubble.className = 'max-w-[85%] bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed shadow';
    if (imageUrl) {
      const img = doc.createElement('img');
      img.src = imageUrl;
      img.className = 'max-h-36 rounded-lg mb-2 border border-indigo-400/40';
      bubble.appendChild(img);
    }
    const p = doc.createElement('p');
    p.className = 'whitespace-pre-wrap';
    p.textContent = text;
    bubble.appendChild(p);
  } else {
    bubble.className = 'max-w-[92%] bg-slate-800 border border-slate-700/80 text-slate-200 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ai-markdown shadow';
    bubble.innerHTML = typeof marked !== 'undefined' ? marked.parse(text) : text;

    const katexAutoRender = win.renderMathInElement || (typeof renderMathInElement === 'function' ? renderMathInElement : null);
    if (typeof katexAutoRender === 'function') {
      katexAutoRender(bubble, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
  }

  wrapper.appendChild(bubble);
  container.appendChild(wrapper);
  container.scrollTop = container.scrollHeight;
}

function tambahBubbleLoading() {
  const doc = getDoc();
  const container = doc.getElementById('chat-messages');
  if (!container) return null;

  const id = 'loading-' + Date.now();
  const wrapper = doc.createElement('div');
  wrapper.id = id;
  wrapper.className = 'flex justify-start';
  wrapper.innerHTML = `
    <div class="bg-slate-800 border border-slate-700/80 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs text-slate-400 flex items-center gap-2">
      <span class="w-2 h-2 rounded-full bg-indigo-400 animate-ping"></span>
      <span>Lagi mikir bentar...</span>
    </div>
  `;
  container.appendChild(wrapper);
  container.scrollTop = container.scrollHeight;
  return id;
}

function hapusBubbleLoading(id) {
  if (!id) return;
  const el = getDoc().getElementById(id);
  if (el) el.remove();
}

function bersihkanChat() {
  if (!confirm('Hapus semua riwayat percakapan yang tersimpan?')) return;
  chatHistory = [];
  localStorage.removeItem(CHAT_HISTORY_KEY);
  tampilkanBannerSelamatDatang();
}

// ==========================================
// 6. KALKULATOR ILMIAH (MATH.JS)
// ==========================================
function tambahInputCalc(val) {
  const display = getDoc().getElementById('calc-display');
  if (!display) return;
  display.value += val;
  display.focus();
}

function clearCalc() {
  const doc = getDoc();
  const display = doc.getElementById('calc-display');
  const result = doc.getElementById('calc-result');
  const history = doc.getElementById('calc-history');
  if (display) display.value = '';
  if (result) result.textContent = '';
  if (history) history.textContent = '';
}

function backspaceCalc() {
  const display = getDoc().getElementById('calc-display');
  if (!display) return;
  display.value = display.value.slice(0, -1);
}

function hitungKalkulator() {
  const doc = getDoc();
  const display = doc.getElementById('calc-display');
  const resultEl = doc.getElementById('calc-result');
  const historyEl = doc.getElementById('calc-history');
  if (!display || !resultEl || !historyEl) return;

  const expr = display.value.trim();
  if (!expr) return;

  try {
    const hasil = math.evaluate(expr);
    const formatted = typeof hasil === 'number' ? Number(hasil.toPrecision(12)).toString() : hasil.toString();
    historyEl.textContent = expr + ' =';
    resultEl.textContent = formatted;
  } catch (err) {
    resultEl.textContent = 'Format ekspresi salah';
  }
}

function kirimHitunganKeAI() {
  const doc = getDoc();
  const display = doc.getElementById('calc-display');
  const resultEl = doc.getElementById('calc-result');
  const expr = display ? display.value.trim() : '';
  const res = resultEl ? resultEl.textContent.trim() : '';

  if (!expr) {
    alert('Ketik dulu hitungan di kalkulator.');
    return;
  }

  switchTab('ai');
  const promptInput = doc.getElementById('prompt-input');
  if (promptInput) {
    promptInput.value = `Jelaskan langkah demi langkah cara menghitung: ${expr}${res && res !== 'Format ekspresi salah' ? ' (hasilnya ' + res + ')' : ''}`;
    autoResizeTextarea(promptInput);
  }
  kirimPertanyaan();
}

// ==========================================
// 7. TRANSLATE (GOOGLE TRANSLATE & GEMINI)
// ==========================================
function tukarBahasaTranslate() {
  const doc = getDoc();
  const src = doc.getElementById('tr-source-lang');
  const tgt = doc.getElementById('tr-target-lang');
  if (!src || !tgt) return;

  if (src.value === 'Deteksi Otomatis') {
    src.value = tgt.value;
    tgt.value = tgt.value === 'Indonesia' ? 'Inggris' : 'Indonesia';
    return;
  }

  const temp = src.value;
  src.value = tgt.value;
  tgt.value = temp;
}

async function jalankanTerjemahan() {
  const doc = getDoc();
  const inputEl = doc.getElementById('tr-input-text');
  const outputEl = doc.getElementById('tr-output-text');
  const srcEl = doc.getElementById('tr-source-lang');
  const tgtEl = doc.getElementById('tr-target-lang');
  const btn = doc.getElementById('btn-run-translate');

  if (!inputEl || !outputEl) return;
  const teks = inputEl.value.trim();
  if (!teks) {
    alert('Masukkan teks yang ingin diterjemahkan.');
    return;
  }

  const apiKey = localStorage.getItem('wgs_gemini_api_key');
  if (!apiKey) {
    alert('Atur Gemini API Key kamu terlebih dahulu di Pengaturan, atau klik tombol Google Translate di kanan atas.');
    switchTab('settings');
    return;
  }

  const sumber = srcEl ? srcEl.value : 'Deteksi Otomatis';
  const target = tgtEl ? tgtEl.value : 'Indonesia';

  if (btn) btn.disabled = true;
  outputEl.textContent = 'Menerjemahkan...';

  try {
    const model = localStorage.getItem('wgs_gemini_model') || DEFAULT_GEMINI_MODEL;
    const systemInstruction = `Kamu adalah penerjemah profesional. Terjemahkan teks dari bahasa "${sumber}" ke bahasa "${target}" secara natural, akurat, dan pertahankan istilah akademik/teknis dengan tepat. Berikan HANYA hasil terjemahannya tanpa penjelasan pembuka atau penutup.`;

    const hasil = await panggilGeminiAPI({
      apiKey,
      model,
      systemInstruction,
      contents: [{ role: 'user', parts: [{ text: teks }] }]
    });

    outputEl.textContent = hasil;
  } catch (err) {
    outputEl.textContent = `Gagal menerjemahkan: ${err.message}`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

function bersihkanTranslate() {
  const doc = getDoc();
  const inputEl = doc.getElementById('tr-input-text');
  const outputEl = doc.getElementById('tr-output-text');
  if (inputEl) inputEl.value = '';
  if (outputEl) outputEl.textContent = 'Hasil terjemahan akan muncul di sini...';
}

function salinHasilTranslate() {
  const doc = getDoc();
  const outputEl = doc.getElementById('tr-output-text');
  if (!outputEl) return;
  const text = outputEl.textContent.trim();
  if (!text || text === 'Hasil terjemahan akan muncul di sini...') return;

  navigator.clipboard?.writeText(text);
  alert('Hasil terjemahan disalin.');
}

function kirimTerjemahanKeAI() {
  const doc = getDoc();
  const inputEl = doc.getElementById('tr-input-text');
  const outputEl = doc.getElementById('tr-output-text');
  const asal = inputEl ? inputEl.value.trim() : '';
  const hasil = outputEl ? outputEl.textContent.trim() : '';

  if (!asal) return;
  switchTab('ai');
  const promptInput = doc.getElementById('prompt-input');
  if (promptInput) {
    promptInput.value = `Tolong jelaskan maksud atau jawab soal berikut:\n"${asal}"${hasil && hasil !== 'Hasil terjemahan akan muncul di sini...' ? `\n\n(Terjemahan: "${hasil}")` : ''}`;
    autoResizeTextarea(promptInput);
  }
}

function bukaGoogleTranslateEksternal() {
  const doc = getDoc();
  const inputEl = doc.getElementById('tr-input-text');
  const teks = inputEl ? inputEl.value.trim() : '';
  const url = teks
    ? `https://translate.google.com/?sl=auto&tl=id&text=${encodeURIComponent(teks)}&op=translate`
    : 'https://translate.google.com/';
  window.open(url, '_blank', 'noopener,noreferrer');
}
