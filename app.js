/* =========================================================
   SSW Pemesinan Logam — App Logic (Vanilla JS)
   Zero dependencies · LocalStorage persistence · JSON Backup
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "ssw_machining_progress_v1";
  const VOCAB = window.VOCAB_DATA || [];
  const EXAMS = window.EXAM_QUESTIONS || [];
  const CHAPTERS = window.CHAPTERS_DATA || [];

  const DIFF_INFO = {
    all: "Semua 198 kosakata teknis dari Bab 1–10 buku resmi Tokutei Ginou (SSW 1) Pemesinan & Pengolahan Logam.",
    easy: "Istilah dasar & paling sering keluar di tempat kerja pabrik dan soal teori (keselamatan, 5S, alat ukur dasar).",
    medium: "Istilah teknis fungsional tingkat menengah (inspeksi, QC, perlakuan panas, proyeksi gambar, kelistrikan).",
    hard: "Istilah lanjutan & spesifik (GD&T, NDT, metalurgi, pengerolan panas/dingin, ekstrusi aluminium)."
  };

  // State
  const defaultState = {
    theme: "light",
    furigana: true,
    module: "vocab", // 'vocab' | 'exam'
    view: "kartu",   // 'kartu' | 'daftar' | 'kuis' | 'materi'
    diff: "all",     // 'all' | 'easy' | 'medium' | 'hard'
    chapter: 0,      // 0 = all chapters, 1..10 = specific
    statusFilters: ["all"], // multi-select: 'all' | 'unmarked' | 'mastered' | 'hard'
    shuffle: false,
    search: "",
    expandedIds: [],
    mastered: {},    // { id: true }
    hard: {},        // { id: true }
    quizMode: "acak4",
    quizStats: {
      totalAnswered: 0,
      totalCorrect: 0,
      lastScore: null,
      bestScore: null,
      sessions: [],
      answers: [] // most recent first
    }
  };

  let state = loadState();
  let cardIndex = 0;
  let cardFlipped = false;
  let orderedDeckCacheKey = "";
  let orderedDeck = [];

  // Quiz session runtime state
  let quizSession = null; // { mode, isCbt, timerSec, timerHandle, items, idx, answered, selected, correctCount, wrongCount, history, finished }
  let autoAdvanceHandle = null;
  let historyFilter = "all";

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(defaultState),
        ...parsed,
        expandedIds: [],
        quizStats: {
          ...structuredClone(defaultState.quizStats),
          ...(parsed.quizStats || {})
        }
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      const toSave = {
        theme: state.theme,
        furigana: state.furigana,
        mastered: state.mastered,
        hard: state.hard,
        quizStats: state.quizStats,
        module: state.module,
        diff: state.diff,
        chapter: state.chapter
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.add("hidden"), 2300);
  }

  function speakJP(text) {
    if (!("speechSynthesis" in window)) {
      showToast("Browser ini belum mendukung suara TTS.");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "ja-JP";
      utter.rate = 0.92;
      const voices = window.speechSynthesis.getVoices();
      const jp = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("ja"));
      if (jp) utter.voice = jp;
      window.speechSynthesis.speak(utter);
    } catch {
      showToast("Gagal memutar audio pelafalan.");
    }
  }

  function getChapterObj(chId) {
    return CHAPTERS.find((c) => c.id === chId);
  }

  function getActivePoolRaw() {
    if (state.module === "exam") {
      return EXAMS.filter((q) => state.chapter === 0 || q.chapter === state.chapter);
    }
    return VOCAB.filter((v) => {
      if (state.chapter !== 0 && v.chapter !== state.chapter) return false;
      if (state.diff !== "all" && v.difficulty !== state.diff) return false;
      return true;
    });
  }

  function matchesStatus(item) {
    const filters = state.statusFilters;
    if (!filters.length || filters.includes("all")) return true;
    const isM = !!state.mastered[item.id];
    const isH = !!state.hard[item.id];
    const isU = !isM && !isH;
    return (
      (filters.includes("mastered") && isM) ||
      (filters.includes("hard") && isH) ||
      (filters.includes("unmarked") && isU)
    );
  }

  function getFilteredItems(includeSearch = false) {
    let list = getActivePoolRaw().filter(matchesStatus);
    if (includeSearch && state.search.trim()) {
      const q = state.search.trim().toLowerCase();
      list = list.filter((it) => {
        if (state.module === "exam") {
          return (
            it.question.toLowerCase().includes(q) ||
            it.explanation.toLowerCase().includes(q) ||
            `bab ${it.chapter}`.includes(q) ||
            it.set_id.toLowerCase().includes(q)
          );
        }
        return (
          it.kanji.toLowerCase().includes(q) ||
          it.hiragana.toLowerCase().includes(q) ||
          it.meaning.toLowerCase().includes(q) ||
          `bab ${it.chapter}`.includes(q)
        );
      });
    }
    return list;
  }

  function getDeck() {
    const filtered = getFilteredItems(false);
    const key = `${state.module}|${state.diff}|${state.chapter}|${state.statusFilters.join(",")}|${state.shuffle}|${filtered.length}`;
    if (key !== orderedDeckCacheKey) {
      orderedDeckCacheKey = key;
      orderedDeck = state.shuffle ? shuffleArray(filtered) : filtered;
      if (cardIndex >= orderedDeck.length) cardIndex = Math.max(0, orderedDeck.length - 1);
    }
    return orderedDeck;
  }

  function invalidateDeck() {
    orderedDeckCacheKey = "";
  }

  function toggleStatusFilter(key) {
    if (key === "all") {
      state.statusFilters = ["all"];
    } else {
      const cur = state.statusFilters.filter((x) => x !== "all");
      const idx = cur.indexOf(key);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(key);
      state.statusFilters = cur.length ? cur : ["all"];
    }
    cardIndex = 0;
    cardFlipped = false;
    invalidateDeck();
    renderActiveView();
  }

  function renderStatusPills(rawList) {
    const total = rawList.length;
    const masteredCnt = rawList.filter((x) => state.mastered[x.id]).length;
    const hardCnt = rawList.filter((x) => state.hard[x.id]).length;
    const unmarkedCnt = rawList.filter((x) => !state.mastered[x.id] && !state.hard[x.id]).length;
    const active = (k) => state.statusFilters.includes(k) ? "active" : "";

    return `
      <div class="status-pills">
        <button class="pill-filter ${active("all")}" data-status="all" type="button">
          Semua <span class="font-mono-num">(${total})</span>
        </button>
        <button class="pill-filter ${active("unmarked")}" data-status="unmarked" type="button">
          Belum ditandai <span class="font-mono-num">(${unmarkedCnt})</span>
        </button>
        <button class="pill-filter is-mastered ${active("mastered")}" data-status="mastered" type="button">
          ✓ Sudah hafal <span class="font-mono-num">(${masteredCnt})</span>
        </button>
        <button class="pill-filter is-hard ${active("hard")}" data-status="hard" type="button">
          ⚠ Sulit <span class="font-mono-num">(${hardCnt})</span>
        </button>
        <span class="pill-hint">· bisa pilih lebih dari 1</span>
      </div>
    `;
  }

  function bindStatusPills(container) {
    container.querySelectorAll("[data-status]").forEach((btn) => {
      btn.addEventListener("click", () => toggleStatusFilter(btn.dataset.status));
    });
  }

  /* =========================================================
     THEME, HEADER & SIDEBAR
     ========================================================= */
  function applyTheme() {
    document.documentElement.classList.toggle("dark", state.theme === "dark");
    $("iconMoon").classList.toggle("hidden", state.theme === "dark");
    $("iconSun").classList.toggle("hidden", state.theme !== "dark");
    $("themeToggleBtn").setAttribute("aria-label", state.theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap");
  }

  function applyFurigana() {
    document.body.classList.toggle("hide-furigana", !state.furigana);
    $("furiganaToggleBtn").classList.toggle("active", state.furigana);
    $("furiganaToggleBtn").setAttribute("aria-pressed", String(state.furigana));
  }

  function renderHeaderAndSidebar() {
    const isExam = state.module === "exam";
    document.body.classList.toggle("mode-exam", isExam);

    $("logoBadge").textContent = isExam ? "試" : "機";
    $("brandTitle").textContent = isExam ? "Latihan Soal PDF" : "SSW Pemesinan";
    $("brandSub").textContent = isExam ? "練習問題 2-1 〜 10-10" : "機械金属加工区分";
    $("moduleSwitchIcon").textContent = isExam ? "←" : "試";
    $("moduleSwitchLabel").textContent = isExam ? "Kembali ke Kotoba" : "Buka Soal Ujian PDF";
    $("examTopBar").classList.toggle("hidden", !isExam);

    // Header progress
    const totalSet = isExam ? EXAMS : VOCAB;
    const masteredCount = totalSet.filter((x) => state.mastered[x.id]).length;
    $("headerProgressText").textContent = `${masteredCount}/${totalSet.length}`;
    $("headerProgressChip").title = isExam ? "Soal yang sudah dikuasai" : "Kosakata yang sudah hafal";

    // Nav tabs
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === state.view);
    });

    // Difficulty panel (only in vocab mode)
    $("difficultyPanel").classList.toggle("hidden", isExam);
    if (!isExam) {
      const chPool = VOCAB.filter((v) => state.chapter === 0 || v.chapter === state.chapter);
      const counts = {
        all: chPool.length,
        easy: chPool.filter((v) => v.difficulty === "easy").length,
        medium: chPool.filter((v) => v.difficulty === "medium").length,
        hard: chPool.filter((v) => v.difficulty === "hard").length
      };
      $("diffList").innerHTML = [
        ["all", "Semua", "dot-all"],
        ["easy", "Easy", "dot-easy"],
        ["medium", "Medium", "dot-medium"],
        ["hard", "Hard", "dot-hard"]
      ].map(([k, label, dot]) => `
        <button class="diff-btn ${state.diff === k ? "active" : ""}" data-diff="${k}" type="button">
          <span class="diff-dot-wrap"><span class="dot ${dot}"></span>${label}</span>
          <span class="diff-count">${counts[k]}</span>
        </button>
      `).join("");
      $("diffHelper").textContent = DIFF_INFO[state.diff];

      $("diffList").querySelectorAll("[data-diff]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.diff = btn.dataset.diff;
          cardIndex = 0;
          cardFlipped = false;
          invalidateDeck();
          saveState();
          renderAll();
        });
      });
    }

    // Chapter list
    const chapterSource = isExam ? EXAMS : VOCAB;
    $("chapterAllBtn").classList.toggle("hidden", state.chapter === 0);
    $("sidebarChapterList").innerHTML = `
      <button class="ch-btn ${state.chapter === 0 ? "active" : ""}" data-ch="0" type="button">
        <span class="ch-btn-left">
          <span class="ch-btn-title">${isExam ? "Semua Soal PDF" : "Semua Bab (1–10)"}</span>
          <span class="ch-btn-sub">${isExam ? "47 set latihan resmi" : "機械金属加工区分"}</span>
        </span>
        <span class="ch-btn-count">${chapterSource.length}</span>
      </button>
      ${CHAPTERS.map((ch) => {
        const cnt = chapterSource.filter((x) => x.chapter === ch.id).length;
        return `
          <button class="ch-btn ${state.chapter === ch.id ? "active" : ""}" data-ch="${ch.id}" type="button" ${isExam && cnt === 0 ? 'style="opacity:0.5"' : ""}>
            <span class="ch-btn-left">
              <span class="ch-btn-title">Bab ${ch.id} · ${escapeHtml(ch.idTitle)}</span>
              <span class="ch-btn-sub font-jp">${escapeHtml(ch.jp)}</span>
            </span>
            <span class="ch-btn-count">${cnt}</span>
          </button>
        `;
      }).join("")}
    `;

    $("sidebarChapterList").querySelectorAll("[data-ch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chapter = Number(btn.dataset.ch);
        cardIndex = 0;
        cardFlipped = false;
        invalidateDeck();
        saveState();
        renderAll();
      });
    });

    // Update active pane visibility
    ["kartu", "daftar", "kuis", "materi"].forEach((v) => {
      const el = $(`view${v[0].toUpperCase()}${v.slice(1)}`);
      el.classList.toggle("hidden", state.view !== v);
    });
  }

  /* =========================================================
     VIEW 1: KARTU (FLASHCARD)
     ========================================================= */
  function renderKartu() {
    const container = $("viewKartu");
    const rawPool = getActivePoolRaw();
    const deck = getDeck();
    const isExam = state.module === "exam";

    if (!deck.length) {
      container.innerHTML = `
        <div class="view-topbar">
          <div class="view-counter">${isExam ? "Soal" : "Kartu"} <span>0</span> dari <span>0</span></div>
          <button class="btn-chip ${state.shuffle ? "active" : ""}" id="kartuShuffleBtn" type="button">
            Acak: ${state.shuffle ? "aktif" : "mati"}
          </button>
        </div>
        ${renderStatusPills(rawPool)}
        <div class="card empty-state">
          <h3>Tidak ada item pada filter ini</h3>
          <p>Coba ganti filter status, level kesulitan, atau pilih bab lain di sidebar.</p>
          <button class="btn-solid" id="resetFiltersBtn" type="button">Tampilkan Semua</button>
        </div>
      `;
      bindStatusPills(container);
      $("kartuShuffleBtn").addEventListener("click", toggleShuffle);
      $("resetFiltersBtn").addEventListener("click", () => {
        state.statusFilters = ["all"];
        state.diff = "all";
        state.chapter = 0;
        invalidateDeck();
        saveState();
        renderAll();
      });
      return;
    }

    const item = deck[cardIndex];
    const isM = !!state.mastered[item.id];
    const isH = !!state.hard[item.id];
    const pct = Math.round(((cardIndex + 1) / deck.length) * 100);
    const chObj = getChapterObj(item.chapter);

    let frontBodyHtml = "";
    let backBodyHtml = "";
    let audioFrontText = "";
    let audioBackText = "";

    if (isExam) {
      audioFrontText = item.question;
      audioBackText = item.explanation;
      const ansLabel = item.type === "ab" ? (item.answer === "A" ? "A · Benar (正しい)" : "B · Salah (間違い)") : item.answer;
      frontBodyHtml = `
        <div class="kanji-hero is-sentence">${item.question_html}</div>
      `;
      backBodyHtml = `
        <div class="back-meaning-block">
          <div class="badge ${item.answer === "B" ? "badge-hard" : "badge-easy"}" style="font-size:13px;padding:5px 12px;">
            Jawaban: ${escapeHtml(ansLabel)}
          </div>
        </div>
        <div class="example-box">
          <div class="example-box-top">
            <span class="pdf-quote-label">Pembahasan Resmi (<span class="font-jp">解説</span> · hal. ${item.book_page})</span>
            <button class="btn-audio" id="btnAudioSent" type="button">🔊 Baca</button>
          </div>
          <p class="example-jp" style="margin-top:6px;">${item.explanation_html}</p>
        </div>
      `;
    } else {
      audioFrontText = item.kanji;
      audioBackText = item.example;
      frontBodyHtml = `
        <div class="kanji-hero">${escapeHtml(item.kanji)}</div>
      `;
      backBodyHtml = `
        <div class="back-meaning-block">
          <div class="back-kanji-sm">${escapeHtml(item.kanji)}</div>
          <div class="back-hira">${escapeHtml(item.hiragana)}</div>
          <div class="back-meaning">${escapeHtml(item.meaning)}</div>
        </div>
        <div class="example-box">
          <div class="example-box-top">
            <p class="example-jp">${item.example_html}</p>
            <button class="btn-audio" id="btnAudioSent" type="button">🔊 Kalimat</button>
          </div>
          <p class="example-id">${escapeHtml(item.example_id)}</p>
        </div>
        ${item.pdf_quote_html ? `
          <div class="pdf-quote-box">
            <div class="pdf-quote-label">Kutipan Asli PDF · hal. ${item.source_page}</div>
            <p class="pdf-quote-text">${item.pdf_quote_html}</p>
          </div>
        ` : ""}
      `;
    }

    container.innerHTML = `
      <div class="view-topbar">
        <div class="view-counter">${isExam ? "Soal" : "Kartu"} <span>${cardIndex + 1}</span> dari <span>${deck.length}</span></div>
        <button class="btn-chip ${state.shuffle ? "active" : ""}" id="kartuShuffleBtn" type="button">
          ⇄ Acak: ${state.shuffle ? "aktif" : "mati"}
        </button>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      ${renderStatusPills(rawPool)}

      <div class="flashcard-stage">
        <div class="flip-scene">
          <div class="flip-card ${cardFlipped ? "is-flipped" : ""}" id="flashcardEl" role="button" tabindex="0" aria-label="Klik untuk membalik kartu">
            <div class="card-face card-face-front">
              <div class="face-top">
                <div class="badge-row">
                  <span class="badge badge-ch">Bab ${item.chapter}${isExam ? ` · ${escapeHtml(item.set_id)}` : ""}</span>
                  ${!isExam ? `<span class="badge badge-${item.difficulty}">${item.difficulty[0].toUpperCase() + item.difficulty.slice(1)}</span>` : `<span class="badge badge-ch">${item.type === "ab" ? "Benar/Salah" : "Pilihan Ganda"}</span>`}
                  ${isM ? `<span class="badge badge-mastered">✓ Hafal</span>` : ""}
                  ${isH ? `<span class="badge badge-status-hard">⚠ Sulit</span>` : ""}
                </div>
                <button class="btn-audio" id="btnAudioFront" type="button">🔊 Suara</button>
              </div>
              <div class="face-front-body">${frontBodyHtml}</div>
              <div class="flip-hint">Ketuk kartu atau tekan <strong>Spasi</strong> untuk membalik</div>
            </div>

            <div class="card-face card-face-back">
              <div class="face-top">
                <div class="badge-row">
                  <span class="badge badge-ch">Bab ${item.chapter} · ${escapeHtml(chObj ? chObj.idTitle : "")}</span>
                </div>
                <button class="btn-audio" id="btnAudioBack" type="button">🔊 ${isExam ? "Soal" : "Kata"}</button>
              </div>
              <div>${backBodyHtml}</div>
              <div class="flip-hint">Ketuk untuk kembali ke sisi depan</div>
            </div>
          </div>
        </div>

        <div class="card flashcard-actions">
          <div class="nav-pair">
            <button class="btn-outline" id="btnPrevCard" type="button" ${cardIndex === 0 ? "disabled" : ""}>← Sebelum</button>
            <button class="btn-solid" id="btnNextCard" type="button" ${cardIndex >= deck.length - 1 ? "disabled" : ""}>Lanjut →</button>
          </div>
          <div class="actions-divider"></div>
          <button class="btn-emerald" id="btnMarkMastered" type="button">
            ${isM ? "✓ Sudah Hafal" : "Hafal (H)"}
          </button>
          <button class="btn-amber" id="btnMarkHard" type="button">
            ${isH ? "⚠ Ditandai Sulit" : "Sulit (S)"}
          </button>
          <div class="actions-divider"></div>
          <button class="btn-danger-ghost" id="btnUnmarkItem" type="button" ${!isM && !isH ? "disabled" : ""}>
            Hapus tanda kartu ini
          </button>
          <button class="btn-danger-ghost" id="btnClearHard" type="button" ${rawPool.some((x) => state.hard[x.id]) ? "" : "disabled"}>
            Hapus semua sulit
          </button>
          <button class="btn-danger-ghost" id="btnClearMastered" type="button" ${rawPool.some((x) => state.mastered[x.id]) ? "" : "disabled"}>
            Lupakan hafalan (${isExam ? "soal" : "bab"})
          </button>
        </div>
      </div>

      <div class="shortcut-hint">
        Pintasan: <kbd>Spasi</kbd> balik · <kbd>←</kbd>/<kbd>→</kbd> navigasi · <kbd>S</kbd> sulit · <kbd>H</kbd> hafal · <kbd>A</kbd> suara
      </div>
    `;

    bindStatusPills(container);
    $("kartuShuffleBtn").addEventListener("click", toggleShuffle);

    const fc = $("flashcardEl");
    fc.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      cardFlipped = !cardFlipped;
      fc.classList.toggle("is-flipped", cardFlipped);
    });

    $("btnAudioFront").addEventListener("click", (e) => {
      e.stopPropagation();
      speakJP(audioFrontText);
    });
    $("btnAudioBack").addEventListener("click", (e) => {
      e.stopPropagation();
      speakJP(audioFrontText);
    });
    if ($("btnAudioSent")) {
      $("btnAudioSent").addEventListener("click", (e) => {
        e.stopPropagation();
        speakJP(audioBackText);
      });
    }

    $("btnPrevCard").addEventListener("click", () => navigateCard(-1));
    $("btnNextCard").addEventListener("click", () => navigateCard(1));
    $("btnMarkMastered").addEventListener("click", () => markCard(item, "mastered"));
    $("btnMarkHard").addEventListener("click", () => markCard(item, "hard"));
    $("btnUnmarkItem").addEventListener("click", () => {
      delete state.mastered[item.id];
      delete state.hard[item.id];
      saveState();
      invalidateDeck();
      renderAll();
    });
    $("btnClearHard").addEventListener("click", () => {
      if (!confirm("Hapus semua tanda Sulit pada daftar aktif ini?")) return;
      rawPool.forEach((x) => delete state.hard[x.id]);
      saveState();
      invalidateDeck();
      renderAll();
      showToast("Semua tanda Sulit dihapus.");
    });
    $("btnClearMastered").addEventListener("click", () => {
      if (!confirm("Reset semua tanda Hafal pada daftar aktif ini?")) return;
      rawPool.forEach((x) => delete state.mastered[x.id]);
      saveState();
      invalidateDeck();
      renderAll();
      showToast("Progres hafalan direset.");
    });
  }

  function navigateCard(delta) {
    const deck = getDeck();
    if (!deck.length) return;
    const next = cardIndex + delta;
    if (next < 0 || next >= deck.length) return;
    cardIndex = next;
    cardFlipped = false;
    renderKartu();
  }

  function markCard(item, type) {
    if (type === "mastered") {
      state.mastered[item.id] = true;
      delete state.hard[item.id];
      showToast(`Ditandai hafal: ${item.kanji || item.set_id}`);
    } else {
      state.hard[item.id] = true;
      delete state.mastered[item.id];
      showToast(`Ditandai sulit: ${item.kanji || item.set_id}`);
    }
    saveState();
    const deck = getDeck();
    // Advance smoothly to next card if available
    if (cardIndex < deck.length - 1) {
      cardIndex += 1;
    }
    cardFlipped = false;
    invalidateDeck();
    renderAll();
  }

  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    cardIndex = 0;
    cardFlipped = false;
    invalidateDeck();
    renderActiveView();
    showToast(state.shuffle ? "Mode acak aktif." : "Urutan asli dikembalikan.");
  }

  /* =========================================================
     VIEW 2: DAFTAR (SEARCHABLE LIST)
     ========================================================= */
  function renderDaftar() {
    const container = $("viewDaftar");
    const rawPool = getActivePoolRaw();
    let list = getFilteredItems(true);
    if (state.shuffle) list = shuffleArray(list);
    const isExam = state.module === "exam";

    container.innerHTML = `
      <div class="search-row">
        <div class="search-input-wrap">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input id="searchInput" class="search-input" type="search" value="${escapeHtml(state.search)}" placeholder="${isExam ? "Cari teks soal, pembahasan, atau bab…" : "Cari kanji, hiragana, arti, atau bab…"}" />
        </div>
        <button class="btn-chip ${state.shuffle ? "active" : ""}" id="daftarShuffleBtn" type="button">
          ⇄ Acak: ${state.shuffle ? "aktif" : "mati"}
        </button>
      </div>
      ${renderStatusPills(rawPool)}
      <div class="view-topbar">
        <div class="view-counter">Menampilkan <span>${list.length}</span> ${isExam ? "soal resmi" : "kosakata"}</div>
      </div>
      ${!list.length ? `
        <div class="card empty-state">
          <h3>Tidak ditemukan</h3>
          <p>Coba kata kunci lain atau ubah filter status di atas.</p>
        </div>
      ` : `
        <div class="list-grid">
          ${list.map((it) => {
            const expanded = state.expandedIds.includes(it.id);
            const isM = !!state.mastered[it.id];
            const isH = !!state.hard[it.id];
            if (isExam) {
              return `
                <article class="list-item" data-item-id="${it.id}">
                  <div class="list-item-head" data-toggle-expand="${it.id}" role="button" tabindex="0">
                    <div class="list-item-main">
                      <div class="badge-row" style="margin-bottom:5px;">
                        <span class="badge badge-ch">Bab ${it.chapter} · ${escapeHtml(it.set_id)}</span>
                        <span class="badge ${it.answer === "B" ? "badge-hard" : "badge-easy"}">Jawab: ${escapeHtml(it.answer)}</span>
                        ${isM ? `<span class="badge badge-mastered">✓ Hafal</span>` : ""}
                        ${isH ? `<span class="badge badge-status-hard">⚠ Sulit</span>` : ""}
                      </div>
                      <div class="list-term is-exam-q">${it.question_html}</div>
                    </div>
                    <div class="list-item-right">
                      <button class="btn-icon-sm" data-speak="${escapeHtml(it.question)}" type="button" title="Putar suara">🔊</button>
                      <span aria-hidden="true">${expanded ? "▲" : "▼"}</span>
                    </div>
                  </div>
                  ${expanded ? `
                    <div class="list-item-body">
                      <div class="pdf-quote-label">Pembahasan Resmi (hal. ${it.book_page})</div>
                      <p class="example-jp" style="font-size:13.5px;margin-top:4px;">${it.explanation_html}</p>
                      <div class="list-actions-row">
                        <button class="btn-audio" data-speak="${escapeHtml(it.explanation)}" type="button">🔊 Baca Pembahasan</button>
                        <div class="badge-row">
                          <button class="btn-chip" data-quick-mark="${it.id}:mastered" type="button">✓ Hafal</button>
                          <button class="btn-chip" data-quick-mark="${it.id}:hard" type="button">⚠ Sulit</button>
                        </div>
                      </div>
                    </div>
                  ` : ""}
                </article>
              `;
            }
            return `
              <article class="list-item" data-item-id="${it.id}">
                <div class="list-item-head" data-toggle-expand="${it.id}" role="button" tabindex="0">
                  <div class="list-item-main">
                    <div class="list-term">${escapeHtml(it.kanji)}</div>
                    <div class="list-hira">${escapeHtml(it.hiragana)}</div>
                    <div class="list-meaning">${escapeHtml(it.meaning)}</div>
                  </div>
                  <div class="list-item-right">
                    <span class="badge badge-${it.difficulty}">${it.difficulty[0].toUpperCase() + it.difficulty.slice(1)}</span>
                    ${isM ? `<span class="badge badge-mastered">✓</span>` : ""}
                    ${isH ? `<span class="badge badge-status-hard">⚠</span>` : ""}
                    <button class="btn-icon-sm" data-speak="${escapeHtml(it.kanji)}" type="button" title="Putar pelafalan">🔊</button>
                    <span aria-hidden="true" style="font-size:11px;color:var(--text-muted);">${expanded ? "▲" : "▼"}</span>
                  </div>
                </div>
                ${expanded ? `
                  <div class="list-item-body">
                    <p class="example-jp">${it.example_html}</p>
                    <p class="example-id">${escapeHtml(it.example_id)}</p>
                    ${it.pdf_quote_html ? `
                      <div class="pdf-quote-box">
                        <div class="pdf-quote-label">Kutipan PDF · hal. ${it.source_page}</div>
                        <p class="pdf-quote-text">${it.pdf_quote_html}</p>
                      </div>
                    ` : ""}
                    <div class="list-actions-row">
                      <button class="btn-audio" data-speak="${escapeHtml(it.example)}" type="button">🔊 Kalimat</button>
                      <div class="badge-row">
                        <span class="badge badge-ch">Bab ${it.chapter}</span>
                        <button class="btn-chip ${isM ? "active" : ""}" data-quick-mark="${it.id}:mastered" type="button">✓ Hafal</button>
                        <button class="btn-chip ${isH ? "active" : ""}" data-quick-mark="${it.id}:hard" type="button">⚠ Sulit</button>
                      </div>
                    </div>
                  </div>
                ` : ""}
              </article>
            `;
          }).join("")}
        </div>
      `}
    `;

    bindStatusPills(container);
    const si = $("searchInput");
    si.addEventListener("input", () => {
      const pos = si.selectionStart;
      state.search = si.value;
      renderDaftar();
      const ns = $("searchInput");
      ns.focus();
      try { ns.setSelectionRange(pos, pos); } catch {}
    });

    $("daftarShuffleBtn").addEventListener("click", () => {
      state.shuffle = !state.shuffle;
      renderDaftar();
    });

    container.querySelectorAll("[data-speak]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        speakJP(btn.dataset.speak);
      });
    });

    container.querySelectorAll("[data-toggle-expand]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        if (e.target.closest("[data-speak]")) return;
        const id = btn.dataset.toggleExpand;
        const idx = state.expandedIds.indexOf(id);
        if (idx >= 0) state.expandedIds.splice(idx, 1);
        else state.expandedIds.push(id);
        renderDaftar();
      });
    });

    container.querySelectorAll("[data-quick-mark]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const [id, kind] = btn.dataset.quickMark.split(":");
        if (kind === "mastered") {
          if (state.mastered[id]) delete state.mastered[id];
          else { state.mastered[id] = true; delete state.hard[id]; }
        } else {
          if (state.hard[id]) delete state.hard[id];
          else { state.hard[id] = true; delete state.mastered[id]; }
        }
        saveState();
        invalidateDeck();
        renderHeaderAndSidebar();
        renderDaftar();
      });
    });
  }

  /* =========================================================
     VIEW 3: KUIS (MULTI-MODEL + OFFICIAL PDF CBT)
     ========================================================= */
  const VOCAB_QUIZ_MODES = [
    ["acak4", "Acak 4", "Acak 4 Model Utama"],
    ["acak5", "Acak 5", "Acak Semua (+Kalimat)"],
    ["k2h", "漢→あ", "Kanji → Hiragana"],
    ["k2id", "漢→ID", "Kanji → Arti"],
    ["id2k", "ID→漢", "Arti → Kanji"],
    ["h2k", "あ→漢", "Hiragana → Kanji"],
    ["s2k", "📖→漢", "Kalimat → Istilah"],
    ["pdf_ab", "A/B PDF", "Soal Resmi PDF (108)"]
  ];

  const EXAM_QUIZ_MODES = [
    ["pdf_all", "Semua PDF", "A/B + Pilihan Ganda (108)"],
    ["pdf_ab", "A/B Saja", "Benar / Salah (101)"],
    ["pdf_mc", "Pilihan Ganda", "QC7, SI & Hitung (7)"],
    ["cbt30", "Simulasi CBT", "30 Soal · 40 Menit · ≥65%"]
  ];

  function buildVocabQuestion(item, mode) {
    let m = mode;
    if (m === "acak4") m = ["k2h", "k2id", "id2k", "h2k"][Math.floor(Math.random() * 4)];
    if (m === "acak5") m = ["k2h", "k2id", "id2k", "h2k", "s2k"][Math.floor(Math.random() * 5)];

    const pool = VOCAB.filter((v) => v.id !== item.id);
    const sameCh = shuffleArray(pool.filter((v) => v.chapter === item.chapter));
    const others = shuffleArray(pool.filter((v) => v.chapter !== item.chapter));
    const distractors = [...sameCh, ...others].slice(0, 3);
    const opts = shuffleArray([item, ...distractors]);

    if (m === "k2h") {
      return {
        kind: "vocab",
        modeTag: "漢→あ · Kanji → Hiragana",
        promptHtml: escapeHtml(item.kanji),
        promptPlain: item.kanji,
        promptLong: false,
        instr: "Pilih cara baca hiragana yang tepat:",
        correctValue: item.hiragana,
        choices: opts.map((o) => ({ value: o.hiragana, label: o.hiragana, ref: o })),
        refItem: item,
        explanationHtml: `<strong>${escapeHtml(item.kanji)}</strong> (${escapeHtml(item.hiragana)}) — ${escapeHtml(item.meaning)}`
      };
    }
    if (m === "k2id") {
      return {
        kind: "vocab",
        modeTag: "漢→ID · Kanji → Arti",
        promptHtml: state.furigana ? `<ruby>${escapeHtml(item.kanji)}<rt>${escapeHtml(item.hiragana)}</rt></ruby>` : escapeHtml(item.kanji),
        promptPlain: item.kanji,
        promptLong: false,
        instr: "Pilih arti bahasa Indonesia yang tepat:",
        correctValue: item.meaning,
        choices: opts.map((o) => ({ value: o.meaning, label: o.meaning, ref: o })),
        refItem: item,
        explanationHtml: `<strong>${escapeHtml(item.kanji)}</strong> (${escapeHtml(item.hiragana)}) — ${escapeHtml(item.meaning)}`
      };
    }
    if (m === "id2k") {
      return {
        kind: "vocab",
        modeTag: "ID→漢 · Arti → Kanji",
        promptHtml: escapeHtml(item.meaning),
        promptPlain: item.meaning,
        promptLong: true,
        instr: "Pilih istilah Jepang yang tepat:",
        correctValue: item.kanji,
        choices: opts.map((o) => ({ value: o.kanji, label: o.kanji, ref: o, isJp: true })),
        refItem: item,
        explanationHtml: `<strong>${escapeHtml(item.kanji)}</strong> (${escapeHtml(item.hiragana)}) — ${escapeHtml(item.meaning)}`
      };
    }
    if (m === "h2k") {
      return {
        kind: "vocab",
        modeTag: "あ→漢 · Hiragana → Kanji",
        promptHtml: escapeHtml(item.hiragana),
        promptPlain: item.hiragana,
        promptLong: false,
        instr: "Pilih penulisan istilah Jepang yang tepat:",
        correctValue: item.kanji,
        choices: opts.map((o) => ({ value: o.kanji, label: o.kanji, ref: o, isJp: true })),
        refItem: item,
        explanationHtml: `<strong>${escapeHtml(item.kanji)}</strong> (${escapeHtml(item.hiragana)}) — ${escapeHtml(item.meaning)}`
      };
    }
    // s2k: blanked example sentence -> term
    const blanked = item.example.replace(item.kanji, "（　　　）");
    return {
      kind: "vocab",
      modeTag: "📖→漢 · Contoh Kalimat → Istilah",
      promptHtml: `${escapeHtml(blanked)}<div style="font-size:13px;font-weight:500;color:var(--text-muted);margin-top:8px;">${escapeHtml(item.example_id)}</div>`,
      promptPlain: item.example,
      promptLong: true,
      instr: "Lengkapi kalimat berikut dengan istilah yang tepat:",
      correctValue: item.kanji,
      choices: opts.map((o) => ({ value: o.kanji, label: o.kanji, ref: o, isJp: true })),
      refItem: item,
      explanationHtml: `${item.example_html}<br/><span style="color:var(--text-muted)">${escapeHtml(item.example_id)}</span>`
    };
  }

  function buildExamQuestion(q) {
    if (q.type === "ab") {
      return {
        kind: "exam",
        isAb: true,
        modeTag: `練習問題 ${q.set_id} · Bab ${q.chapter} (hal. ${q.book_page})`,
        promptHtml: q.question_html,
        promptPlain: q.question,
        promptLong: true,
        instr: q.instruction_html || "正しい場合はA、間違っている場合はBを選びなさい。",
        correctValue: q.answer,
        choices: [
          { value: "A", label: "A · Benar (正しい)" },
          { value: "B", label: "B · Salah (間違い)" }
        ],
        refItem: q,
        explanationHtml: q.explanation_html
      };
    }
    return {
      kind: "exam",
      isAb: false,
      modeTag: `練習問題 ${q.set_id} · Bab ${q.chapter} (hal. ${q.book_page})`,
      promptHtml: q.question_html,
      promptPlain: q.question,
      promptLong: true,
      instr: q.instruction_html || "Pilih jawaban yang paling tepat:",
      correctValue: q.answer,
      choices: shuffleArray(q.options).map((opt) => ({ value: opt, label: opt, isJp: true })),
      refItem: q,
      explanationHtml: q.explanation_html
    };
  }

  function startQuiz(mode, requestedCount) {
    stopQuizTimer();
    clearTimeout(autoAdvanceHandle);

    let items = [];
    let isCbt = mode === "cbt30";

    if (mode === "pdf_all" || mode === "pdf_ab" || mode === "pdf_mc" || isCbt) {
      let pool = EXAMS.filter((q) => state.chapter === 0 || q.chapter === state.chapter);
      if (mode === "pdf_ab" && state.module === "exam") pool = pool.filter((q) => q.type === "ab");
      if (mode === "pdf_mc") pool = pool.filter((q) => q.type === "mc");
      if (isCbt) {
        // CBT uses full textbook pool (all chapters)
        pool = EXAMS.filter((q) => q.type === "ab");
        requestedCount = 30;
      }
      if (!pool.length) {
        showToast("Tidak ada soal PDF untuk bab ini. Pilih Semua Bab!");
        return;
      }
      const n = Math.min(requestedCount || pool.length, pool.length);
      items = shuffleArray(pool).slice(0, n).map(buildExamQuestion);
    } else {
      const pool = VOCAB.filter((v) => {
        if (state.chapter !== 0 && v.chapter !== state.chapter) return false;
        if (state.diff !== "all" && v.difficulty !== state.diff) return false;
        return true;
      });
      if (!pool.length) {
        showToast("Tidak ada kosakata untuk filter ini.");
        return;
      }
      const n = Math.min(requestedCount || pool.length, pool.length);
      items = shuffleArray(pool).slice(0, n).map((it) => buildVocabQuestion(it, mode));
    }

    quizSession = {
      mode,
      isCbt,
      timerSec: isCbt ? 40 * 60 : 0,
      timerHandle: null,
      items,
      idx: 0,
      answered: false,
      selected: null,
      correctCount: 0,
      wrongCount: 0,
      history: [],
      finished: false
    };

    if (isCbt) {
      quizSession.timerHandle = setInterval(() => {
        if (!quizSession || quizSession.finished) return stopQuizTimer();
        quizSession.timerSec -= 1;
        const el = $("quizTimer");
        if (el) el.textContent = formatTime(quizSession.timerSec);
        if (quizSession.timerSec <= 0) {
          finishQuiz();
        }
      }, 1000);
    }

    renderKuis();
  }

  function stopQuizTimer() {
    if (quizSession && quizSession.timerHandle) {
      clearInterval(quizSession.timerHandle);
      quizSession.timerHandle = null;
    }
  }

  function formatTime(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function answerQuizChoice(val) {
    if (!quizSession || quizSession.answered || quizSession.finished) return;
    const q = quizSession.items[quizSession.idx];
    const isCorrect = val === q.correctValue;
    quizSession.answered = true;
    quizSession.selected = val;
    if (isCorrect) quizSession.correctCount += 1;
    else quizSession.wrongCount += 1;

    const chosenObj = q.choices.find((c) => c.value === val);
    const entry = {
      prompt: q.promptPlain,
      modeTag: q.modeTag,
      selected: chosenObj ? chosenObj.label : val,
      correct: q.choices.find((c) => c.value === q.correctValue)?.label || q.correctValue,
      isCorrect,
      ts: Date.now()
    };
    quizSession.history.push(entry);

    // Global stats
    state.quizStats.totalAnswered += 1;
    if (isCorrect) state.quizStats.totalCorrect += 1;
    state.quizStats.answers.unshift(entry);
    if (state.quizStats.answers.length > 200) state.quizStats.answers.pop();
    saveState();

    renderKuis();

    if (isCorrect && !quizSession.isCbt) {
      autoAdvanceHandle = setTimeout(() => {
        nextQuizQuestion();
      }, 680);
    }
  }

  function nextQuizQuestion() {
    clearTimeout(autoAdvanceHandle);
    if (!quizSession) return;
    if (quizSession.idx + 1 >= quizSession.items.length) {
      finishQuiz();
    } else {
      quizSession.idx += 1;
      quizSession.answered = false;
      quizSession.selected = null;
      renderKuis();
    }
  }

  function finishQuiz() {
    stopQuizTimer();
    clearTimeout(autoAdvanceHandle);
    if (!quizSession) return;
    quizSession.finished = true;
    const total = quizSession.correctCount + quizSession.wrongCount;
    const score = total > 0 ? Math.round((quizSession.correctCount / total) * 100) : 0;
    if (total > 0) {
      state.quizStats.lastScore = score;
      if (state.quizStats.bestScore === null || score > state.quizStats.bestScore) {
        state.quizStats.bestScore = score;
      }
      state.quizStats.sessions.unshift({
        mode: quizSession.mode,
        score,
        correct: quizSession.correctCount,
        total,
        ts: Date.now()
      });
      if (state.quizStats.sessions.length > 15) state.quizStats.sessions.pop();
      saveState();
    }
    renderKuis();
  }

  function renderKuis() {
    const container = $("viewKuis");
    const isExam = state.module === "exam";

    // ACTIVE SESSION
    if (quizSession && !quizSession.finished) {
      const q = quizSession.items[quizSession.idx];
      const total = quizSession.items.length;
      const pct = Math.round(((quizSession.idx + 1) / total) * 100);
      const keys = ["A", "B", "C", "D"];

      let feedbackHtml = "";
      if (quizSession.answered) {
        const ok = quizSession.selected === q.correctValue;
        const chosenObj = q.choices.find((c) => c.value === quizSession.selected);
        const correctObj = q.choices.find((c) => c.value === q.correctValue);
        const distractorRef = chosenObj && chosenObj.ref ? ` ← ${escapeHtml(chosenObj.ref.kanji)} (${escapeHtml(chosenObj.ref.hiragana)})` : "";
        feedbackHtml = `
          <div class="feedback-panel ${ok ? "is-ok" : ""}">
            <div class="feedback-title">${ok ? "✓ Jawaban Benar!" : "✕ Kurang tepat — cek pembahasannya:"}</div>
            ${!ok ? `
              <div class="feedback-compare">
                <div class="compare-box correct">
                  <div class="cmp-label">Jawaban Benar</div>
                  <div><strong>${escapeHtml(correctObj ? correctObj.label : q.correctValue)}</strong></div>
                </div>
                <div class="compare-box wrong">
                  <div class="cmp-label">Pilihanmu</div>
                  <div>${escapeHtml(chosenObj ? chosenObj.label : quizSession.selected)}${distractorRef}</div>
                </div>
              </div>
            ` : ""}
            <p class="feedback-expl">${q.explanationHtml}</p>
            <button class="btn-solid" id="btnNextQ" type="button">
              ${quizSession.idx + 1 >= total ? "Lihat Hasil →" : "Soal Berikutnya →"}
            </button>
          </div>
        `;
      }

      container.innerHTML = `
        <div class="card quiz-session-card">
          <div class="quiz-session-head">
            <div>
              <div class="view-counter">Soal <span>${quizSession.idx + 1}</span> dari <span>${total}</span></div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${escapeHtml(q.modeTag)}</div>
            </div>
            <div class="badge-row">
              ${quizSession.isCbt ? `<span class="quiz-timer" id="quizTimer">${formatTime(quizSession.timerSec)}</span>` : ""}
              <button class="btn-audio" id="btnQuizAudio" type="button">🔊 Baca</button>
              <button class="btn-outline" id="btnEndQuiz" type="button" style="padding:7px 12px;font-size:12.5px;">Selesai</button>
            </div>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>

          <div class="quiz-prompt-box">
            <div class="quiz-prompt-instr">${q.instr}</div>
            <div class="quiz-prompt-main ${q.promptLong ? "is-long" : ""}">${q.promptHtml}</div>
          </div>

          <div class="quiz-choices ${q.isAb ? "is-ab" : ""}">
            ${q.choices.map((c, i) => {
              let cls = "";
              if (quizSession.answered) {
                if (c.value === q.correctValue) cls = "is-correct";
                else if (c.value === quizSession.selected) cls = "is-wrong";
                else cls = "is-dimmed";
              }
              return `
                <button class="choice-btn ${cls}" data-choice-idx="${i}" type="button" ${quizSession.answered ? "disabled" : ""}>
                  <span class="choice-key">${q.isAb ? c.value : keys[i]}</span>
                  <span class="${c.isJp ? "font-jp" : ""}">${escapeHtml(c.label)}</span>
                </button>
              `;
            }).join("")}
          </div>

          ${feedbackHtml}
          <div class="shortcut-hint" style="margin-top:14px;">
            Tekan <kbd>A</kbd>–<kbd>${q.isAb ? "B" : "D"}</kbd> atau <kbd>1</kbd>–<kbd>${q.choices.length}</kbd> untuk memilih · <kbd>Enter</kbd> lanjut
          </div>
        </div>
      `;

      $("btnQuizAudio").addEventListener("click", () => speakJP(q.promptPlain));
      $("btnEndQuiz").addEventListener("click", finishQuiz);
      if ($("btnNextQ")) $("btnNextQ").addEventListener("click", nextQuizQuestion);
      container.querySelectorAll("[data-choice-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.choiceIdx);
          answerQuizChoice(q.choices[idx].value);
        });
      });
      return;
    }

    // FINISHED RESULTS
    if (quizSession && quizSession.finished) {
      const total = quizSession.correctCount + quizSession.wrongCount;
      const score = total > 0 ? Math.round((quizSession.correctCount / total) * 100) : 0;
      const passed = score >= 65;
      const wrongs = quizSession.history.filter((h) => !h.isCorrect);
      const rights = quizSession.history.filter((h) => h.isCorrect);

      container.innerHTML = `
        <div class="card result-card">
          <div class="score-circle ${passed ? "pass" : "fail"}">
            <div class="score-num">${score}</div>
            <div class="score-label">${passed ? "Lulus" : "Ulangi"}</div>
          </div>
          <h2 style="margin:0 0 6px;">${passed ? "Mantap! Di atas standar kelulusan 65%" : "Masih perlu dipelajari lagi, semangat!"}</h2>
          <p style="margin:0 0 18px;color:var(--text-muted);font-size:13.5px;">
            ${quizSession.correctCount} benar · ${quizSession.wrongCount} salah (dari ${total} soal dijawab)
          </p>
          <div class="badge-row" style="justify-content:center;">
            <button class="btn-solid" id="btnRetryQuiz" type="button">Kuis Baru (Acak Ulang)</button>
            <button class="btn-outline" id="btnBackSetup" type="button">Kembali ke Pengaturan</button>
          </div>
          <div class="result-grid">
            <div class="result-col">
              <h4 style="color:var(--rose);">Perlu Diperbaiki (${wrongs.length})</h4>
              ${wrongs.length ? wrongs.map((w) => `
                <div class="review-row">
                  <div class="font-jp" style="font-weight:700;">${escapeHtml(w.prompt)}</div>
                  <div style="color:var(--emerald);">Benar: ${escapeHtml(w.correct)}</div>
                  <div style="color:var(--rose);">Pilihanmu: ${escapeHtml(w.selected)}</div>
                </div>
              `).join("") : '<p style="font-size:12.5px;color:var(--text-muted);">Tidak ada jawaban salah 🎉</p>'}
            </div>
            <div class="result-col">
              <h4 style="color:var(--emerald);">Jawaban Benar (${rights.length})</h4>
              ${rights.length ? rights.map((r) => `
                <div class="review-row">
                  <div class="font-jp" style="font-weight:700;">${escapeHtml(r.prompt)}</div>
                  <div style="color:var(--emerald);">✓ ${escapeHtml(r.correct)}</div>
                </div>
              `).join("") : '<p style="font-size:12.5px;color:var(--text-muted);">Belum ada jawaban benar.</p>'}
            </div>
          </div>
        </div>
      `;

      $("btnRetryQuiz").addEventListener("click", () => startQuiz(quizSession.mode, quizSession.items.length));
      $("btnBackSetup").addEventListener("click", () => { quizSession = null; renderKuis(); });
      return;
    }

    // SETUP SCREEN
    const modes = isExam ? EXAM_QUIZ_MODES : VOCAB_QUIZ_MODES;
    if (!modes.some((m) => m[0] === state.quizMode)) state.quizMode = modes[0][0];

    const activePool = getActivePoolRaw();
    const maxCount =
      state.quizMode === "pdf_all" ? EXAMS.filter((q) => state.chapter === 0 || q.chapter === state.chapter).length :
      state.quizMode === "pdf_ab" ? EXAMS.filter((q) => (state.module === "exam" ? q.type === "ab" : true) && (state.chapter === 0 || q.chapter === state.chapter)).length :
      state.quizMode === "pdf_mc" ? EXAMS.filter((q) => q.type === "mc" && (state.chapter === 0 || q.chapter === state.chapter)).length :
      activePool.length;
    const stats = state.quizStats;
    const acc = stats.totalAnswered > 0 ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100) : 0;

    container.innerHTML = `
      <div class="card quiz-setup-card">
        <h2>Pengaturan Kuis Pilihan Ganda</h2>
        <p class="quiz-setup-sub">
          ${state.chapter === 0 ? "Semua Bab (1–10)" : `Bab ${state.chapter} · ${escapeHtml(getChapterObj(state.chapter)?.idTitle || "")}`}
          · Target kelulusan ujian Tokutei Ginou: <strong>≥ 65%</strong>
        </p>

        <div class="quiz-mode-grid">
          ${modes.map(([id, code, label]) => `
            <button class="quiz-mode-btn ${state.quizMode === id ? "active" : ""}" data-qmode="${id}" type="button">
              <span class="qm-code">${code}</span>
              <span class="qm-label">${label}</span>
            </button>
          `).join("")}
        </div>

        <div class="quiz-options-row">
          ${state.quizMode === "cbt30" ? `
            <button class="btn-teal-solid" id="btnStartCbtInline" type="button">Mulai Simulasi CBT (30 Soal · 40 Menit)</button>
          ` : `
            ${[10, 20, 50, 100].filter((n) => n < maxCount).map((n) => `
              <button class="preset-btn" data-preset="${n}" type="button">${n} soal</button>
            `).join("")}
            <button class="preset-btn" data-preset="${maxCount}" type="button">Semua (${maxCount})</button>
          `}
        </div>

        ${state.quizMode !== "cbt30" ? `
          <form class="custom-count-form" id="customQuizForm">
            <input id="customQuizCount" class="num-input" type="number" min="1" max="${Math.max(1, maxCount)}" placeholder="Jumlah soal (1–${maxCount})…" />
            <button class="btn-solid" type="submit">Mulai</button>
          </form>
        ` : ""}
      </div>

      <div class="card stats-card">
        <div class="stats-head">
          <h3>Statistik Performa Kuis</h3>
          <div class="badge-row">
            <button class="btn-chip" id="btnOpenHistory" type="button">Riwayat Jawaban (${stats.answers.length})</button>
            <button class="btn-danger-ghost" id="btnResetStats" type="button" ${stats.totalAnswered === 0 ? "disabled" : ""}>Hapus Riwayat</button>
          </div>
        </div>
        <div class="stats-grid">
          <div class="stat-tile">
            <div class="stat-label">Persentase Benar</div>
            <div class="stat-value">${acc}%</div>
            <div class="stat-sub">${stats.totalCorrect}/${stats.totalAnswered} jawaban benar</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Skor Terakhir</div>
            <div class="stat-value">${stats.lastScore !== null ? stats.lastScore : "—"}</div>
            <div class="stat-sub">${stats.sessions.length} sesi selesai</div>
          </div>
          <div class="stat-tile">
            <div class="stat-label">Skor Terbaik</div>
            <div class="stat-value">${stats.bestScore !== null ? stats.bestScore : "—"}</div>
            <div class="stat-sub">Standar lulus: 65</div>
          </div>
        </div>
        ${stats.sessions.length ? `
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;font-weight:700;">Riwayat Skor Terakhir:</div>
          <div class="badge-row">
            ${stats.sessions.slice(0, 8).map((s) => `
              <span class="badge ${s.score >= 65 ? "badge-easy" : "badge-hard"}">${s.score} (${s.correct}/${s.total})</span>
            `).join("")}
          </div>
        ` : `<p style="margin:0;font-size:12.5px;color:var(--text-muted);">Belum ada sesi kuis yang selesai. Mulai kuis di atas untuk melacak progresmu!</p>`}
      </div>
    `;

    container.querySelectorAll("[data-qmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quizMode = btn.dataset.qmode;
        renderKuis();
      });
    });

    container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => startQuiz(state.quizMode, Number(btn.dataset.preset)));
    });

    if ($("btnStartCbtInline")) {
      $("btnStartCbtInline").addEventListener("click", () => startQuiz("cbt30", 30));
    }

    if ($("customQuizForm")) {
      $("customQuizForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const val = parseInt($("customQuizCount").value, 10) || Math.min(10, maxCount);
        startQuiz(state.quizMode, Math.max(1, Math.min(maxCount, val)));
      });
    }

    $("btnOpenHistory").addEventListener("click", openHistoryModal);
    $("btnResetStats").addEventListener("click", () => {
      if (!confirm("Hapus seluruh riwayat dan statistik kuis?")) return;
      state.quizStats = structuredClone(defaultState.quizStats);
      saveState();
      renderKuis();
      showToast("Riwayat kuis telah dihapus.");
    });
  }

  /* =========================================================
     VIEW 4: MATERI (RINGKASAN 10 BAB PDF)
     ========================================================= */
  function renderMateri() {
    const container = $("viewMateri");
    const list = state.chapter === 0 ? CHAPTERS : CHAPTERS.filter((c) => c.id === state.chapter);

    container.innerHTML = `
      <div class="materi-list">
        ${list.map((ch) => {
          const vCount = VOCAB.filter((v) => v.chapter === ch.id).length;
          const qCount = EXAMS.filter((q) => q.chapter === ch.id).length;
          return `
            <article class="card materi-card">
              <div class="materi-head">
                <div>
                  <span class="materi-ch-badge">Bab ${ch.id} · ${escapeHtml(ch.pages)}</span>
                  <h2 class="materi-title">${escapeHtml(ch.idTitle)}</h2>
                  <p class="materi-jp">${escapeHtml(ch.jp)}</p>
                </div>
                <div class="badge-row">
                  <span class="badge badge-ch">${vCount} kosakata</span>
                  <span class="badge badge-ch">${qCount} soal PDF</span>
                </div>
              </div>
              <p class="materi-overview">${escapeHtml(ch.overview)}</p>
              <ul class="materi-points">
                ${ch.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join("")}
              </ul>
              ${ch.table ? `
                <div class="table-wrap">
                  <table class="materi-table">
                    <caption>${escapeHtml(ch.table.title)}</caption>
                    <thead>
                      <tr>${ch.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
                    </thead>
                    <tbody>
                      ${ch.table.rows.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>
              ` : ""}
              <div class="materi-cta">
                <button class="btn-solid" data-jump-ch="${ch.id}" data-jump-view="kartu" data-jump-mod="vocab" type="button">Flashcard Bab ${ch.id}</button>
                <button class="btn-outline" data-jump-ch="${ch.id}" data-jump-view="daftar" data-jump-mod="vocab" type="button">Daftar Kosakata</button>
                ${qCount > 0 ? `<button class="btn-teal-solid" data-jump-ch="${ch.id}" data-jump-view="kuis" data-jump-mod="exam" type="button">Latihan ${qCount} Soal PDF</button>` : ""}
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;

    container.querySelectorAll("[data-jump-ch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chapter = Number(btn.dataset.jumpCh);
        state.module = btn.dataset.jumpMod;
        state.view = btn.dataset.jumpView;
        state.diff = "all";
        state.statusFilters = ["all"];
        cardIndex = 0;
        cardFlipped = false;
        quizSession = null;
        invalidateDeck();
        saveState();
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  /* =========================================================
     HISTORY MODAL
     ========================================================= */
  function openHistoryModal() {
    historyFilter = "all";
    renderHistoryModal();
    $("historyModal").classList.remove("hidden");
  }

  function renderHistoryModal() {
    document.querySelectorAll("[data-hfilter]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.hfilter === historyFilter);
    });
    const answers = state.quizStats.answers || [];
    const filtered = answers.filter((a) => {
      if (historyFilter === "wrong") return !a.isCorrect;
      if (historyFilter === "correct") return a.isCorrect;
      return true;
    });
    $("historyModalBody").innerHTML = filtered.length ? filtered.map((a) => `
      <div class="review-row">
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
          <span class="badge ${a.isCorrect ? "badge-easy" : "badge-hard"}">${a.isCorrect ? "✓ Benar" : "✕ Salah"}</span>
          <span style="font-size:11px;color:var(--text-muted);">${escapeHtml(a.modeTag)}</span>
        </div>
        <div class="font-jp" style="font-weight:700;">${escapeHtml(a.prompt)}</div>
        <div style="font-size:12.5px;">Jawaban benar: <strong style="color:var(--emerald);">${escapeHtml(a.correct)}</strong>${!a.isCorrect ? ` · Pilihanmu: <span style="color:var(--rose);">${escapeHtml(a.selected)}</span>` : ""}</div>
      </div>
    `).join("") : `<div class="empty-state"><p>Tidak ada data pada filter ini.</p></div>`;
  }

  /* =========================================================
     BACKUP & RESTORE
     ========================================================= */
  function exportBackup() {
    const payload = {
      app: "SSW Pemesinan Logam",
      exportedAt: new Date().toISOString(),
      mastered: state.mastered,
      hard: state.hard,
      quizStats: state.quizStats
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ssw-pemesinan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup progres berhasil diunduh.");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (data.mastered) state.mastered = data.mastered;
        if (data.hard) state.hard = data.hard;
        if (data.quizStats) state.quizStats = { ...structuredClone(defaultState.quizStats), ...data.quizStats };
        saveState();
        invalidateDeck();
        renderAll();
        showToast("Progres berhasil dipulihkan!");
      } catch {
        showToast("File JSON tidak valid.");
      }
    };
    reader.readAsText(file);
  }

  /* =========================================================
     RENDER & GLOBAL EVENTS
     ========================================================= */
  function renderActiveView() {
    if (state.view === "kartu") renderKartu();
    else if (state.view === "daftar") renderDaftar();
    else if (state.view === "kuis") renderKuis();
    else if (state.view === "materi") renderMateri();
  }

  function renderAll() {
    applyTheme();
    applyFurigana();
    renderHeaderAndSidebar();
    renderActiveView();
  }

  function bindGlobalEvents() {
    $("brandBtn").addEventListener("click", () => {
      state.module = "vocab";
      state.view = "kartu";
      state.chapter = 0;
      state.diff = "all";
      state.statusFilters = ["all"];
      quizSession = null;
      invalidateDeck();
      renderAll();
    });

    $("moduleSwitchBtn").addEventListener("click", () => {
      stopQuizTimer();
      clearTimeout(autoAdvanceHandle);
      state.module = state.module === "vocab" ? "exam" : "vocab";
      state.chapter = 0;
      state.statusFilters = ["all"];
      state.search = "";
      cardIndex = 0;
      cardFlipped = false;
      quizSession = null;
      state.quizMode = state.module === "exam" ? "pdf_all" : "acak4";
      invalidateDeck();
      saveState();
      renderAll();
    });

    $("startCbtBtn").addEventListener("click", () => {
      state.view = "kuis";
      renderHeaderAndSidebar();
      startQuiz("cbt30", 30);
    });

    $("furiganaToggleBtn").addEventListener("click", () => {
      state.furigana = !state.furigana;
      applyFurigana();
      saveState();
      if (state.view === "kuis" && quizSession && !quizSession.finished) renderKuis();
    });

    $("themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveState();
    });

    $("backupBtn").addEventListener("click", exportBackup);
    $("restoreBtn").addEventListener("click", () => $("restoreFileInput").click());
    $("restoreFileInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) importBackup(file);
      e.target.value = "";
    });

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.view !== "kuis") {
          stopQuizTimer();
          clearTimeout(autoAdvanceHandle);
        }
        state.view = btn.dataset.view;
        renderHeaderAndSidebar();
        renderActiveView();
      });
    });

    $("chapterAllBtn").addEventListener("click", () => {
      state.chapter = 0;
      cardIndex = 0;
      cardFlipped = false;
      invalidateDeck();
      saveState();
      renderAll();
    });

    // Modal controls
    $("closeHistoryModal").addEventListener("click", () => $("historyModal").classList.add("hidden"));
    $("historyModal").addEventListener("click", (e) => {
      if (e.target === $("historyModal")) $("historyModal").classList.add("hidden");
    });
    document.querySelectorAll("[data-hfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        historyFilter = btn.dataset.hfilter;
        renderHistoryModal();
      });
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || !$("historyModal").classList.contains("hidden")) return;

      if (state.view === "kartu") {
        const deck = getDeck();
        if (!deck.length) return;
        const item = deck[cardIndex];
        if (e.code === "Space") {
          e.preventDefault();
          cardFlipped = !cardFlipped;
          const fc = $("flashcardEl");
          if (fc) fc.classList.toggle("is-flipped", cardFlipped);
        } else if (e.key === "ArrowRight") navigateCard(1);
        else if (e.key === "ArrowLeft") navigateCard(-1);
        else if (e.key.toLowerCase() === "h") markCard(item, "mastered");
        else if (e.key.toLowerCase() === "s") markCard(item, "hard");
        else if (e.key.toLowerCase() === "a") speakJP(state.module === "exam" ? item.question : item.kanji);
      } else if (state.view === "kuis" && quizSession && !quizSession.finished) {
        const q = quizSession.items[quizSession.idx];
        if (quizSession.answered) {
          if (e.key === "Enter" || e.code === "Space") {
            e.preventDefault();
            nextQuizQuestion();
          }
          return;
        }
        const k = e.key.toUpperCase();
        const keyMap = { A: 0, B: 1, C: 2, D: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
        if (k in keyMap && keyMap[k] < q.choices.length) {
          e.preventDefault();
          answerQuizChoice(q.choices[keyMap[k]].value);
        }
      }
    });
  }

  // Boot
  bindGlobalEvents();
  renderAll();
})();
