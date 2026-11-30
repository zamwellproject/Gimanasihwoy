// ==========================================
// KONFIGURASI KEAMANAN & STORAGE
// ==========================================
const APP_PASSWORD_HASH = "yangbuatbaikbener26";
const SESSION_AUTH_KEY = "wgs_session_unlocked";
const CHAT_HISTORY_KEY = "wgs_chat_history_v1";

// State Global
let currentImageBase64 = null;
let currentImageMimeType = null;
let pipWindow = null;
let chatHistory = [];
let isPopupWebFullscreen = false;

// Inisialisasi saat halaman dimuat
document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  cekStatusKunci();
  muatPengaturan();
  muatRiwayatChat();
  setupPasteImageListener(document);
  setupFullscreenListeners(document);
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

// ==========================================
// 0. GERBANG PASSWORD (SESSION STORAGE)
// ==========================================
function cekStatusKunci() {
  const isUnlocked = sessionStorage.getItem(SESSION_AUTH_KEY) === 'true';
  const authGate = document.getElementById('auth-gate');
  const appContainer = document.getElementById('app-container');

  if (!authGate || !appContainer) return;

  if (isUnlocked) {
    authGate.classList.add('hidden');
    appContainer.classList.remove('hidden');
  } else {
    authGate.classList.remove('hidden');
    appContainer.classList.add('hidden');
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
  if (pipWindow) tutupModeMelayang();
  cekStatusKunci();
}

// ==========================================
// 1. MANAJEMEN TAB & PENGATURAN (BYOK)
// ==========================================
function switchTab(tabName) {
  const doc = getDoc();
  const panels = ['ai', 'calc', 'settings'];
  panels.forEach(p => {
    const el = doc.getElementById(`panel-${p}`);
    if (el) el.classList.add('hidden');
  });

  const activePanel = doc.getElementById(`panel-${tabName}`);
  if (activePanel) activePanel.classList.remove('hidden');

  ['ai', 'calc'].forEach(btn => {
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
  const savedModel = localStorage.getItem('wgs_gemini_model') || 'gemini-2.5-flash';

  const keyInput = doc.getElementById('api-key-input');
  const modelSelect = doc.getElementById('model-select');
  if (keyInput) keyInput.value = savedKey;
  if (modelSelect) modelSelect.value = savedModel;

  updateStatusBadge(Boolean(savedKey));
}

function simpanPengaturan() {
  const doc = getDoc();
  const keyInput = doc.getElementById('api-key-input');
  const modelSelect = doc.getElementById('model-select');
  if (!keyInput || !modelSelect) return;

  const nilaiKey = keyInput.value.trim();
  const nilaiModel = modelSelect.value;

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
// 2. MODE SPLIT WEB SOAL, POP-UP MELAYANG &
//    WEB BROWSER + FULL SCREEN DI MODE POP-UP
// ==========================================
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

function normalisasiUrl(rawUrl) {
  let url = (rawUrl || '').trim();
  if (!url) return '';
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  return url;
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
}

function togglePopupWebDrawer(forceOpen = null) {
  const doc = getDoc();
  const drawer = doc.getElementById('popup-web-drawer');
  if (!drawer) return;

  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : drawer.classList.contains('hidden');
  if (shouldOpen) {
    drawer.classList.remove('hidden');
    const urlInput = doc.getElementById('popup-web-url');
    if (urlInput) urlInput.focus();
  } else {
    keluarPopupWebFullscreen();
    drawer.classList.add('hidden');
  }
  refreshIcons(doc);
}

function muatWebDiPopup() {
  const doc = getDoc();
  const input = doc.getElementById('popup-web-url');
  const iframe = doc.getElementById('popup-web-iframe');
  const emptyState = doc.getElementById('popup-web-empty');
  if (!input || !iframe) return;

  const url = normalisasiUrl(input.value);
  if (!url) return;

  input.value = url;
  iframe.src = url;
  if (emptyState) emptyState.classList.add('hidden');
}

function bukaWebDiTabBaruPopup() {
  const doc = getDoc();
  const input = doc.getElementById('popup-web-url');
  const iframe = doc.getElementById('popup-web-iframe');
  const targetUrl = normalisasiUrl(input ? input.value : '') || (iframe && iframe.src !== 'about:blank' ? iframe.src : '');
  if (!targetUrl) {
    alert('Masukkan URL web terlebih dahulu.');
    return;
  }
  window.open(targetUrl, '_blank', 'noopener,noreferrer');
}

function sinkronStatusTombolFullscreen() {
  const doc = getDoc();
  const stage = doc.getElementById('popup-web-stage');
  const label = doc.getElementById('popup-fullscreen-label');
  const icon = doc.getElementById('popup-fullscreen-icon');
  const nativeFsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
  const active = Boolean(nativeFsEl) || isPopupWebFullscreen;

  if (stage) {
    if (active) {
      stage.classList.add('fixed', 'inset-0', 'z-50', 'w-screen', 'h-screen', 'rounded-none');
    } else {
      stage.classList.remove('fixed', 'inset-0', 'z-50', 'w-screen', 'h-screen', 'rounded-none');
    }
  }

  if (label) {
    label.textContent = active ? 'Keluar Full Screen' : 'Full Screen Web';
  }
  if (icon) {
    icon.setAttribute('data-lucide', active ? 'minimize-2' : 'maximize-2');
    refreshIcons(doc);
  }
}

async function togglePopupWebFullscreen() {
  const doc = getDoc();
  const stage = doc.getElementById('popup-web-stage');
  const drawer = doc.getElementById('popup-web-drawer');
  if (!stage) return;

  if (drawer && drawer.classList.contains('hidden')) {
    drawer.classList.remove('hidden');
  }

  const nativeFsEl = doc.fullscreenElement || doc.webkitFullscreenElement;

  if (nativeFsEl || isPopupWebFullscreen) {
    try {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
    } catch (_) {
      // Abaikan jika tidak dalam native fullscreen
    }
    isPopupWebFullscreen = false;
    sinkronStatusTombolFullscreen();
    return;
  }

  try {
    if (stage.requestFullscreen) {
      await stage.requestFullscreen();
      isPopupWebFullscreen = true;
    } else if (stage.webkitRequestFullscreen) {
      stage.webkitRequestFullscreen();
      isPopupWebFullscreen = true;
    } else {
      isPopupWebFullscreen = true;
    }
  } catch (_) {
    // Fallback ekspansi penuh di dalam jendela pop-up jika browser membatasi Fullscreen API
    isPopupWebFullscreen = true;
  }

  sinkronStatusTombolFullscreen();
}

function keluarPopupWebFullscreen() {
  const doc = getDoc();
  const nativeFsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
  if (nativeFsEl) {
    try {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    } catch (_) {
      // Abaikan
    }
  }
  isPopupWebFullscreen = false;
  sinkronStatusTombolFullscreen();
}

function setupFullscreenListeners(targetDoc) {
  if (!targetDoc) return;
  const handler = () => {
    const activeFs = targetDoc.fullscreenElement || targetDoc.webkitFullscreenElement;
    if (!activeFs && isPopupWebFullscreen) {
      isPopupWebFullscreen = false;
    }
    sinkronStatusTombolFullscreen();
  };
  targetDoc.addEventListener('fullscreenchange', handler);
  targetDoc.addEventListener('webkitfullscreenchange', handler);
}

function sinkronVisibilitasKontrolPopup() {
  const doc = getDoc();
  const isInPip = Boolean(pipWindow);
  const drawer = doc.getElementById('popup-web-drawer');
  const webBtn = doc.getElementById('btn-popup-web');

  if (webBtn) {
    webBtn.classList.toggle('hidden', !isInPip);
  }
  if (!isInPip && drawer) {
    keluarPopupWebFullscreen();
    drawer.classList.add('hidden');
  }
  refreshIcons(doc);
}

async function toggleModeMelayang() {
  if (pipWindow) {
    tutupModeMelayang();
    return;
  }

  if (!('documentPictureInPicture' in window)) {
    const popupWin = window.open(
      window.location.href,
      'WoiGimanaSihPopUp',
      'width=460,height=720,resizable=yes'
    );
    if (!popupWin) {
      toggleSplitWebSoal();
    }
    return;
  }

  try {
    pipWindow = await window.documentPictureInPicture.requestWindow({
      width: 460,
      height: 700,
    });

    [...document.styleSheets].forEach((styleSheet) => {
      try {
        const cssRules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
        const style = pipWindow.document.createElement('style');
        style.textContent = cssRules;
        pipWindow.document.head.appendChild(style);
      } catch (e) {
        if (styleSheet.href) {
          const link = pipWindow.document.createElement('link');
          link.rel = 'stylesheet';
          link.href = styleSheet.href;
          pipWindow.document.head.appendChild(link);
        }
      }
    });

    document.querySelectorAll('style').forEach(s => {
      pipWindow.document.head.appendChild(s.cloneNode(true));
    });

    pipWindow.document.body.className = 'bg-slate-950 text-slate-100 m-0 p-0 overflow-hidden';

    const assistantPanel = document.getElementById('assistant-main-panel');
    assistantPanel.classList.remove('md:max-w-md', 'mx-auto');
    assistantPanel.classList.add('w-full', 'h-screen');
    pipWindow.document.body.append(assistantPanel);

    document.getElementById('app-container').classList.add('hidden');
    document.getElementById('pip-placeholder').classList.remove('hidden');

    sinkronVisibilitasKontrolPopup();
    togglePopupWebDrawer(true);

    pipWindow.addEventListener('pagehide', () => {
      kembalikanKeTabUtama();
    });

    setupPasteImageListener(pipWindow.document);
    setupFullscreenListeners(pipWindow.document);

  } catch (err) {
    console.error('Gagal membuka PiP:', err);
    toggleSplitWebSoal();
  }
}

function tutupModeMelayang() {
  if (pipWindow) {
    keluarPopupWebFullscreen();
    pipWindow.close();
    kembalikanKeTabUtama();
  }
}

function kembalikanKeTabUtama() {
  if (!pipWindow) return;
  keluarPopupWebFullscreen();
  const assistantPanel = pipWindow.document.getElementById('assistant-main-panel') || document.getElementById('assistant-main-panel');
  const workspaceGrid = document.getElementById('workspace-grid');
  if (assistantPanel && workspaceGrid) {
    assistantPanel.classList.add('md:max-w-md', 'mx-auto');
    assistantPanel.classList.remove('w-full', 'h-screen');
    workspaceGrid.append(assistantPanel);
  }
  const placeholder = document.getElementById('pip-placeholder');
  const appContainer = document.getElementById('app-container');
  if (placeholder) placeholder.classList.add('hidden');
  if (appContainer) appContainer.classList.remove('hidden');
  pipWindow = null;
  sinkronVisibilitasKontrolPopup();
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
// 5. KONEKSI KE GEMINI API (CLIENT-SIDE)
// ==========================================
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
      inline_data: {
        mime_type: currentImageMimeType,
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
    const model = localStorage.getItem('wgs_gemini_model') || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: contentsPayload
      })
    });

    const data = await response.json().catch(() => ({}));
    hapusBubbleLoading(loadingId);

    if (!response.ok) {
      const errMsg = data.error?.message || `HTTP ${response.status}: Terjadi kesalahan saat menghubungi Gemini API.`;
      tambahBubbleChat('ai', `⚠️ **Error:** ${errMsg}`);
    } else {
      const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Tidak ada jawaban dari AI.';
      tambahBubbleChat('ai', replyText);
    }
  } catch (error) {
    hapusBubbleLoading(loadingId);
    tambahBubbleChat('ai', `⚠️ **Koneksi Gagal:** ${error.message}`);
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
