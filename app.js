(() => {
  const PAGE_SIZE = 25;

  const state = {
    data: null,
    tab: "level",
    jobFilter: "ALL",
    search: "",
    page: 1,
  };

  function fmtKr(n) {
    if (!n || n <= 0) return "-";
    const num = Math.floor(n);
    const jo = Math.floor(num / 1e12);
    const eok = Math.floor((num % 1e12) / 1e8);
    const man = Math.floor((num % 1e8) / 1e4);
    if (jo > 0) return eok > 0 ? `${jo}조 ${eok.toLocaleString()}억` : `${jo}조`;
    if (eok > 0) return man > 0 ? `${eok.toLocaleString()}억 ${man.toLocaleString()}만` : `${eok.toLocaleString()}억`;
    if (man > 0) return `${man.toLocaleString()}만`;
    return num.toLocaleString();
  }

  function fmtSec(sec) {
    if (sec === undefined || sec === null || sec >= 999999) return "-";
    const total = Math.max(0, Number(sec));
    const m = Math.floor(total / 60);
    const s = (total % 60).toFixed(1);
    return m > 0 ? `${m}분 ${s.padStart(4, "0")}초` : `${s}초`;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function avatarUrl(row) {
    const id = row.uuid || row.mcName || "MHF_Steve";
    return `https://mc-heads.net/avatar/${encodeURIComponent(id)}/32`;
  }

  function getActiveList() {
    if (!state.data) return [];
    const r = state.data.rankings || {};
    if (state.tab === "level") return r.level || [];
    if (state.tab === "cp") return r.cp || [];
    if (state.tab === "arcadia") return r.arcadiaWeek || [];
    if (state.tab === "maze") return r.maze || [];
    return [];
  }

  function getFilteredList() {
    const raw = getActiveList();
    const q = state.search.trim().toLowerCase();
    return raw.filter((row) => {
      if (state.jobFilter !== "ALL" && row.job !== state.jobFilter) return false;
      if (q) {
        const hay = `${row.nick || ""} ${row.mcName || ""} ${row.guild || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function syncJobSelect() {
    const sel = document.getElementById("jobSelect");
    const list = getActiveList();
    const counts = {};
    for (let i = 0; i < list.length; i++) {
      const j = list[i].job;
      if (j && j !== "모험가") counts[j] = (counts[j] || 0) + 1;
    }
    const jobs = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    let html = `<option value="ALL">전체 직업</option>`;
    for (const j of jobs) {
      html += `<option value="${esc(j)}">${esc(j)} (${counts[j]})</option>`;
    }
    sel.innerHTML = html;
    sel.value = counts[state.jobFilter] ? state.jobFilter : "ALL";
    state.jobFilter = sel.value;
  }

  function renderMazeTop3() {
    const bar = document.getElementById("genesisBanner");
    if (state.tab !== "maze") {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const top3 = state.data.mazeTop3 || ["", "", ""];
    document.getElementById("genesisSlots").innerHTML = [0, 1, 2]
      .map((i) => {
        const nm = top3[i];
        return `<span>${i + 1}호 ${nm ? `<strong>${esc(nm)}</strong>` : `<span class="dim">미달성</span>`}</span>`;
      })
      .join("");
  }

  function renderPodium(filtered) {
    const el = document.getElementById("podium");
    const show =
      state.page === 1 &&
      state.search.trim() === "" &&
      state.jobFilter === "ALL" &&
      filtered.length > 0;
    if (!show) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    el.classList.remove("hidden");
    const top3 = filtered.slice(0, 3);
    el.innerHTML = top3
      .map((row, idx) => {
        const rank = idx + 1;
        const infoParts = [];
        if (row.job) infoParts.push(esc(row.job));
        if (row.guild) infoParts.push(esc(row.guild));
        let mainVal = "-";
        let subVal = "";
        if (state.tab === "level") {
          mainVal = `Lv.${row.level}`;
          subVal = row.cp > 0 ? `전투력 ${fmtKr(row.cp)}` : "";
        } else if (state.tab === "cp") {
          mainVal = fmtKr(row.cp);
          subVal = `Lv.${row.level}`;
        } else if (state.tab === "arcadia") {
          mainVal = fmtKr(row.damage);
          subVal = `초당 ${fmtKr(row.dps)}/s`;
        } else {
          mainVal = row.cleared ? `완주 (${row.stage}단계)` : `${row.stage}단계`;
          subVal = fmtSec(row.sec);
        }
        const av = `https://mc-heads.net/avatar/${encodeURIComponent(row.uuid || row.mcName || "MHF_Steve")}/64`;
        return `
          <div class="podium-card p${rank}">
            <div class="podium-rank">${rank}위</div>
            <img class="podium-head" src="${av}" alt="" width="58" height="58" decoding="async"
                 onerror="this.onerror=null;this.src='https://mc-heads.net/avatar/MHF_Steve/64'" />
            <div class="podium-nick">${esc(row.nick)}</div>
            <div class="podium-info">${infoParts.join(" · ") || "-"}</div>
            <div class="podium-val">${esc(mainVal)}</div>
            ${subVal ? `<div class="podium-sub">${esc(subVal)}</div>` : ""}
          </div>`;
      })
      .join("");
  }

  function render() {
    renderMazeTop3();

    const titles = {
      level: "레벨 랭킹",
      cp: "전투력 랭킹",
      arcadia: "타워 오브 아르카디아 (주간)",
      maze: "아스테리아 미궁 랭킹",
    };
    document.getElementById("tableTitle").textContent = titles[state.tab];

    const filtered = getFilteredList();
    document.getElementById("tableCount").textContent = `${filtered.length}명`;
    renderPodium(filtered);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    const thead = document.getElementById("tableHead");
    const tbody = document.getElementById("tableBody");
    const empty = document.getElementById("emptyState");

    if (state.tab === "level") {
      thead.innerHTML = `<tr><th style="width:60px">순위</th><th>닉네임</th><th>직업</th><th>길드</th><th class="num">레벨</th><th class="num">최고 전투력</th></tr>`;
    } else if (state.tab === "cp") {
      thead.innerHTML = `<tr><th style="width:60px">순위</th><th>닉네임</th><th>직업</th><th>길드</th><th class="num">최고 전투력</th><th class="num">레벨</th></tr>`;
    } else if (state.tab === "arcadia") {
      thead.innerHTML = `<tr><th style="width:60px">순위</th><th>닉네임</th><th>직업</th><th>길드</th><th class="num">2분 누적 피해</th><th class="num">초당 DPS</th></tr>`;
    } else {
      thead.innerHTML = `<tr><th style="width:60px">순위</th><th>닉네임</th><th>직업</th><th>길드</th><th class="num">단계</th><th class="num">달성 시간</th></tr>`;
    }

    if (pageRows.length === 0) {
      tbody.innerHTML = "";
      empty.classList.remove("hidden");
    } else {
      empty.classList.add("hidden");
      const html = new Array(pageRows.length);
      for (let i = 0; i < pageRows.length; i++) {
        const row = pageRows[i];
        const rCls = row.rank <= 3 ? `r${row.rank}` : "";
        const mcSub = row.mcName && row.mcName.toLowerCase() !== (row.nick || "").toLowerCase()
          ? `<span class="mc-id">${esc(row.mcName)}</span>`
          : "";
        let c5 = "";
        let c6 = "";
        if (state.tab === "level") {
          c5 = `<span class="val-accent">Lv.${row.level}</span>`;
          c6 = `<span class="val-sub">${fmtKr(row.cp)}</span>`;
        } else if (state.tab === "cp") {
          c5 = `<span class="val-accent">${fmtKr(row.cp)}</span>`;
          c6 = `<span class="val-sub">Lv.${row.level}</span>`;
        } else if (state.tab === "arcadia") {
          c5 = `<span class="val-accent">${fmtKr(row.damage)}</span>`;
          c6 = `<span class="val-sub">${fmtKr(row.dps)}/s</span>`;
        } else {
          c5 = row.cleared
            ? `<span class="val-accent">완주 (${row.stage}단계)</span>`
            : `<span class="val-main">${row.stage}단계</span>`;
          c6 = `<span class="val-sub">${fmtSec(row.sec)}</span>`;
        }

        html[i] = `<tr>
          <td class="rank-cell ${rCls}">${row.rank}</td>
          <td>
            <div class="user-cell">
              <img class="head-img" src="${avatarUrl(row)}" alt="" width="26" height="26" loading="lazy" decoding="async"
                   onerror="this.onerror=null;this.src='https://mc-heads.net/avatar/MHF_Steve/32'" />
              <div><span class="nick">${esc(row.nick)}</span>${mcSub}</div>
            </div>
          </td>
          <td class="job-text">${row.job ? esc(row.job) : "-"}</td>
          <td class="guild-text">${row.guild ? esc(row.guild) : "-"}</td>
          <td class="num">${c5}</td>
          <td class="num">${c6}</td>
        </tr>`;
      }
      tbody.innerHTML = html.join("");
    }

    // Pagination
    const pag = document.getElementById("pagination");
    if (totalPages <= 1) {
      pag.innerHTML = "";
    } else {
      let pHtml = `<button class="page-btn" data-p="${state.page - 1}" ${state.page <= 1 ? "disabled" : ""}>이전</button>`;
      for (let p = 1; p <= totalPages; p++) {
        pHtml += `<button class="page-btn ${p === state.page ? "active" : ""}" data-p="${p}">${p}</button>`;
      }
      pHtml += `<button class="page-btn" data-p="${state.page + 1}" ${state.page >= totalPages ? "disabled" : ""}>다음</button>`;
      pag.innerHTML = pHtml;
      pag.querySelectorAll(".page-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = Number(btn.dataset.p);
          if (next >= 1 && next <= totalPages && next !== state.page) {
            state.page = next;
            render();
            window.scrollTo({ top: 0 });
          }
        });
      });
    }
  }

  function bindEvents() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.tab = btn.dataset.tab;
        state.jobFilter = "ALL";
        state.page = 1;
        syncJobSelect();
        render();
      });
    });

    document.getElementById("jobSelect").addEventListener("change", (e) => {
      state.jobFilter = e.target.value;
      state.page = 1;
      render();
    });

    let searchTimer = null;
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("clearSearch");
    input.addEventListener("input", () => {
      clearBtn.classList.toggle("hidden", input.value === "");
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = input.value;
        state.page = 1;
        render();
      }, 120);
    });
    clearBtn.addEventListener("click", () => {
      input.value = "";
      state.search = "";
      state.page = 1;
      clearBtn.classList.add("hidden");
      render();
    });
  }

  async function loadLiveData() {
    if (location.protocol === "http:" || location.protocol === "https:") {
      try {
        const res = await fetch(`data/ranking.json?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const fresh = await res.json();
          if (!state.data || fresh.updatedAt !== state.data.updatedAt) {
            state.data = fresh;
            applyHeaderStats();
            syncJobSelect();
            render();
          }
          return true;
        }
      } catch (_) {}
    }
    return false;
  }

  function applyHeaderStats() {
    const s = state.data.stats || {};
    document.getElementById("updatedAt").textContent = `${state.data.updatedAt || ""}`;
    document.getElementById("footerStats").textContent =
      `총 ${(s.totalPlayers || 0).toLocaleString()}명 · 최고 Lv.${s.maxLevel || 0} · 길드 ${(s.totalGuilds || 0).toLocaleString()}개`;
  }

  async function init() {
    bindEvents();
    const ok = await loadLiveData();
    if (!ok && window.SOUL_RANKING) {
      state.data = window.SOUL_RANKING;
      applyHeaderStats();
      syncJobSelect();
      render();
    }
    if (!state.data) {
      document.getElementById("updatedAt").textContent = "데이터 없음";
      return;
    }
    // 5분마다 화면 깜빡임 없이 최신 ranking.json 자동 갱신
    if (location.protocol === "http:" || location.protocol === "https:") {
      setInterval(loadLiveData, 5 * 60 * 1000);
    }
  }

  init();
})();
