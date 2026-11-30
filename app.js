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

// Inisialisasi saat halaman dimuat
document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  cekStatusKunci();
  muatPengaturan();
  muatRiwayatChat();
  setupPasteImageListener();
});

// ==========================================
// 0. GERBANG PASSWORD (SESSION STORAGE)
// Menggunakan sessionStorage agar otomatis terhapus
// saat tab atau browser ditutup!
// ==========================================
function cekStatusKunci() {
  const isUnlocked = sessionStorage.getItem(SESSION_AUTH_KEY) === 'true';
  const authGate = document.getElementById('auth-gate');
  const appContainer = document.getElementById('app-container');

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
  const panels = ['ai', 'calc', 'settings'];
  panels.forEach(p => {
    const el = getDoc().getElementById(`panel-${p}`);
    if (el) el.classList.add('hidden');
  });

  const activePanel = getDoc().getElementById(`panel-${tabName}`);
  if (activePanel) activePanel.classList.remove('hidden');

  ['ai', 'calc'].forEach(btn => {
    const b = getDoc().getElementById(`tab-btn-${btn}`);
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

function getDoc() {
  return pipWindow ? pipWindow.document : document;
}

function muatPengaturan() {
  const savedKey = localStorage.getItem('wgs_gemini_api_key') || '';
  const savedModel = localStorage.getItem('wgs_gemini_model') || 'gemini-2.5-flash';

  const keyInput = getDoc().getElementById('api-key-input');
  const modelSelect = getDoc().getElementById('model-select');
  if (keyInput) keyInput.value = savedKey;
  if (modelSelect) modelSelect.value = savedModel;

  updateStatusBadge(Boolean(savedKey));
}

function simpanPengaturan() {
  const keyInput = getDoc().getElementById('api-key-input').value.trim();
  const modelSelect = getDoc().getElementById('model-select').value;

  if (!keyInput) {
    alert('Masukkan Gemini API Key terlebih dahulu.');
    return;
  }

  localStorage.setItem('wgs_gemini_api_key', keyInput);
  localStorage.setItem('wgs_gemini_model', modelSelect);
  updateStatusBadge(true);
  switchTab('ai');
}

function hapusApiKey() {
  localStorage.removeItem('wgs_gemini_api_key');
  getDoc().getElementById('api-key-input').value = '';
  updateStatusBadge(false);
}

function toggleShowApiKey() {
  const input = getDoc().getElementById('api-key-input');
  input.type = input.type === 'password' ? 'text' : 'password';
}

function updateStatusBadge(isReady) {
  const dot = getDoc().getElementById('status-dot');
  const text = getDoc().getElementById('status-text');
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
// 2. MODE SPLIT WEB SOAL (OPTIMAL UNTUK SAFARI IPAD)
// & MODE POP-UP MELAYANG (DESKTOP / FALLBACK SAFARI)
// ==========================================
function toggleSplitWebSoal() {
  const splitPanel = document.getElementById('split-web-panel');
  const assistantPanel = document.getElementById('assistant-main-panel');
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
  let url = input.value.trim();

  if (!url) return;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
    input.value = url;
  }

  iframe.src = url;
  emptyState.classList.add('hidden');
}

async function toggleModeMelayang() {
  if (pipWindow) {
    tutupModeMelayang();
    return;
  }

  // Cek dukungan Document Picture-in-Picture (Didukung Chrome/Edge Desktop, TIDAK didukung Safari iPadOS)
  if (!('documentPictureInPicture' in window)) {
    // Di Safari iPad: coba buka jendela baru, atau aktifkan Split Web Soal internal
    const popupWin = window.open(window.location.href, 'WoiGimanaSihPopUp', 'width=420,height=680,resizable=yes');
    if (!popupWin) {
      // Jika pop-up diblokir Safari, otomatis buka Split Web Soal berdampingan
      toggleSplitWebSoal();
    }
    return;
  }

  try {
    pipWindow = await window.documentPictureInPicture.requestWindow({
      width: 410,
      height: 640,
    });

    [...document.styleSheets].forEach((styleSheet) => {
      try {
        const cssRules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
        const style = document.createElement('style');
        style.textContent = cssRules;
        pipWindow.document.head.appendChild(style);
      } catch (e) {
        if (styleSheet.href) {
          const link = document.createElement('link');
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

    pipWindow.addEventListener('pagehide', () => {
      kembalikanKeTabUtama();
    });

    setupPasteImageListener(pipWindow.document);

  } catch (err) {
    console.error('Gagal membuka PiP:', err);
    toggleSplitWebSoal();
  }
}

function tutupModeMelayang() {
  if (pipWindow) {
    pipWindow.close();
    kembalikanKeTabUtama();
  }
}

function kembalikanKeTabUtama() {
  if (!pipWindow) return;
  const assistantPanel = pipWindow.document.getElementById('assistant-main-panel') || document.getElementById('assistant-main-panel');
  const workspaceGrid = document.getElementById('workspace-grid');
  if (assistantPanel && workspaceGrid) {
    assistantPanel.classList.add('md:max-w-md', 'mx-auto');
    assistantPanel.classList.remove('w-full', 'h-screen');
    workspaceGrid.append(assistantPanel);
  }
  document.getElementById('pip-placeholder').classList.add('hidden');
  document.getElementById('app-container').classList.remove('hidden');
  pipWindow = null;
}

// ==========================================
// 3. UPLOAD & PASTE GAMBAR SOAL
// ==========================================
function handleImageUpload(event) {
  const file = event.target.files[0];
  if (file) prosesFileGambar(file);
}

function setupPasteImageListener(targetDoc = document) {
  targetDoc.addEventListener('paste', (event) => {
    const items = (event.clipboardData || event.originalEvent.clipboardData).items;
    for (let item of items) {
      if (item.type.indexOf('image') !== -1) {
        const file = item.getAsFile();
        prosesFileGambar(file);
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

    const previewBox = getDoc().getElementById('image-preview-box');
    const previewThumb = getDoc().getElementById('image-preview-thumb');
    previewThumb.src = dataUrl;
    previewBox.classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function hapusGambar() {
  currentImageBase64 = null;
  currentImageMimeType = null;
  getDoc().getElementById('image-preview-box').classList.add('hidden');
  getDoc().getElementById('file-input').value = '';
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
    // Batasi 40 pesan terakhir agar localStorage tidak penuh oleh gambar base64
    const trimmed = chatHistory.slice(-40);
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(trimmed));
  } catch (e) {
    // Jika kuota localStorage penuh karena gambar besar, simpan teksnya saja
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

  const promptEl = getDoc().getElementById('prompt-input');
  const userText = promptEl.value.trim();
  if (!userText && !currentImageBase64) return;

  const mode = getDoc().getElementById('mode-jawaban').value;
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

  // Bangun konteks percakapan (6 pesan terakhir) agar AI nyambung dengan obrolan sebelumnya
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

  // Reset input
  promptEl.value = '';
  promptEl.style.height = 'auto';
  hapusGambar();

  const loadingId = tambahBubbleLoading();
  const btnSend = getDoc().getElementById('btn-send');
  btnSend.disabled = true;

  try {
    const model = localStorage.getItem('wgs_gemini_model') || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: contentsPayload
      })
    });

    const data = await response.json();
    hapusBubbleLoading(loadingId);

    if (!response.ok) {
      const errMsg = data.error?.message || 'Terjadi kesalahan saat menghubungi Gemini API.';
      tambahBubbleChat('ai', `⚠️ **Error:** ${errMsg}`);
    } else {
      const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Tidak ada jawaban dari AI.';
      tambahBubbleChat('ai', replyText);
    }
  } catch (error) {
    hapusBubbleLoading(loadingId);
    tambahBubbleChat('ai', `⚠️ **Koneksi Gagal:** ${error.message}`);
  } finally {
    btnSend.disabled = false;
  }
}

function tambahBubbleChat(sender, text, imageUrl = null) {
  chatHistory.push({ sender, text, imageUrl, timestamp: Date.now() });
  simpanRiwayatChat();
  renderBubbleDOM(sender, text, imageUrl);
}

function renderBubbleDOM(sender, text, imageUrl = null) {
  const container = getDoc().getElementById('chat-messages');
  const wrapper = document.createElement('div');
  wrapper.className = sender === 'user' ? 'flex justify-end' : 'flex justify-start';

  const bubble = document.createElement('div');
  if (sender === 'user') {
    bubble.className = 'max-w-[85%] bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed shadow';
    if (imageUrl) {
      const img = document.createElement('img');
      img.src = imageUrl;
      img.className = 'max-h-36 rounded-lg mb-2 border border-indigo-400/40';
      bubble.appendChild(img);
    }
    const p = document.createElement('p');
    p.className = 'whitespace-pre-wrap';
    p.textContent = text;
    bubble.appendChild(p);
  } else {
    bubble.className = 'max-w-[92%] bg-slate-800 border border-slate-700/80 text-slate-200 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ai-markdown shadow';
    bubble.innerHTML = marked.parse(text);
    if (typeof renderMathInElement === 'function') {
      renderMathInElement(bubble, {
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
  const container = getDoc().getElementById('chat-messages');
  const id = 'loading-' + Date.now();
  const wrapper = document.createElement('div');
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
  display.value += val;
  display.focus();
}

function clearCalc() {
  getDoc().getElementById('calc-display').value = '';
  getDoc().getElementById('calc-result').textContent = '';
  getDoc().getElementById('calc-history').textContent = '';
}

function backspaceCalc() {
  const display = getDoc().getElementById('calc-display');
  display.value = display.value.slice(0, -1);
}

function hitungKalkulator() {
  const display = getDoc().getElementById('calc-display');
  const resultEl = getDoc().getElementById('calc-result');
  const historyEl = getDoc().getElementById('calc-history');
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
  const expr = getDoc().getElementById('calc-display').value.trim();
  const res = getDoc().getElementById('calc-result').textContent.trim();
  if (!expr) {
    alert('Ketik dulu hitungan di kalkulator.');
    return;
  }
  switchTab('ai');
  const promptInput = getDoc().getElementById('prompt-input');
  promptInput.value = `Jelaskan langkah demi langkah cara menghitung: ${expr}${res && res !== 'Format ekspresi salah' ? ' (hasilnya ' + res + ')' : ''}`;
  kirimPertanyaan();
}
