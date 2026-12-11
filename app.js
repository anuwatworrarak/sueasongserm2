(function () {
  "use strict";

  const STORAGE_KEY = "sua_songserm_gen2_demo_overrides_v1";
  const PASSCODE_SESSION_KEY = "sua_songserm_gen2_unlocked";

  const REGION_ORDER = [
    "ส่วนกลาง",
    "ภาคเหนือ",
    "ภาคตะวันออกเฉียงเหนือ",
    "ภาคกลางและปริมณฑล",
    "ภาคตะวันออก",
    "ภาคตะวันตก",
    "ภาคใต้"
  ];

  const AVATAR_COLORS = [
    "#14532d",
    "#166534",
    "#15803d",
    "#0f766e",
    "#b45309",
    "#92400e",
    "#1e3a8a",
    "#4338ca"
  ];

  const state = {
    members: [],
    filtered: [],
    view: "cards",
    activeQuick: "all",
    selectedMemberId: null
  };

  // DOM References
  const el = {
    passcodeOverlay: document.getElementById("passcodeOverlay"),
    passcodeForm: document.getElementById("passcodeForm"),
    passcodeInput: document.getElementById("passcodeInput"),
    passcodeError: document.getElementById("passcodeError"),
    togglePasscodePreviewBtn: document.getElementById("togglePasscodePreviewBtn"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),

    statTotal: document.getElementById("statTotal"),
    statProvinces: document.getElementById("statProvinces"),
    statCentral: document.getElementById("statCentral"),
    statRegional: document.getElementById("statRegional"),

    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    regionFilter: document.getElementById("regionFilter"),
    unitTypeFilter: document.getElementById("unitTypeFilter"),
    positionFilter: document.getElementById("positionFilter"),
    levelFilter: document.getElementById("levelFilter"),
    provinceFilter: document.getElementById("provinceFilter"),
    sortSelect: document.getElementById("sortSelect"),
    resetAllBtn: document.getElementById("resetAllBtn"),
    resultsSummary: document.getElementById("resultsSummary"),
    sheetSyncStatus: document.getElementById("sheetSyncStatus"),
    directoryContainer: document.getElementById("directoryContainer"),

    memberModal: document.getElementById("memberModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    modalAvatar: document.getElementById("modalAvatar"),
    modalMemberId: document.getElementById("modalMemberId"),
    modalMemberRegion: document.getElementById("modalMemberRegion"),
    modalMemberGroup: document.getElementById("modalMemberGroup"),
    modalMemberName: document.getElementById("modalMemberName"),
    modalMemberNickname: document.getElementById("modalMemberNickname"),
    modalMemberRole: document.getElementById("modalMemberRole"),
    modalOrg: document.getElementById("modalOrg"),
    modalProvince: document.getElementById("modalProvince"),
    modalUnitType: document.getElementById("modalUnitType"),
    modalExpertise: document.getElementById("modalExpertise"),
    modalMottoWrap: document.getElementById("modalMottoWrap"),
    modalMotto: document.getElementById("modalMotto"),
    modalCallBtn: document.getElementById("modalCallBtn"),
    modalCopyLineBtn: document.getElementById("modalCopyLineBtn"),
    modalVcardBtn: document.getElementById("modalVcardBtn"),
    demoEditDetails: document.getElementById("demoEditDetails"),
    demoEditForm: document.getElementById("demoEditForm"),
    clearDemoEditBtn: document.getElementById("clearDemoEditBtn")
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMemberNo(id) {
    return "#" + String(id).padStart(3, "0");
  }

  function stripThaiPrefix(fullName) {
    const prefixes = [
      "ว่าที่ร้อยตรีหญิง",
      "ว่าที่ร้อยเอก",
      "ว่าที่ร้อยตรี",
      "นางสาว",
      "นาง",
      "นาย"
    ];
    let cleaned = String(fullName || "").trim();
    for (const prefix of prefixes) {
      if (cleaned.startsWith(prefix)) {
        cleaned = cleaned.slice(prefix.length).trim();
        break;
      }
    }
    return cleaned;
  }

  function getThaiInitial(fullName) {
    const base = stripThaiPrefix(fullName);
    if (!base) return "ส";
    const leadingVowels = new Set(["เ", "แ", "โ", "ใ", "ไ"]);
    for (const ch of base) {
      if (!leadingVowels.has(ch) && ch !== " ") {
        return ch;
      }
    }
    return base[0];
  }

  function getAvatarColor(id) {
    return AVATAR_COLORS[(id - 1) % AVATAR_COLORS.length];
  }

  function normalizeImageUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    // Convert Google Drive file sharing links to direct thumbnail image URLs
    const match1 = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match1) {
      return `https://drive.google.com/thumbnail?id=${match1[1]}&sz=w400`;
    }
    const match2 = raw.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
    if (match2) {
      return `https://drive.google.com/thumbnail?id=${match2[1]}&sz=w400`;
    }
    return raw;
  }

  function loadDemoOverrides() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveDemoOverrides(overrides) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
    } catch {
      // Ignore storage quota errors
    }
  }

  function buildMembersWithOverrides(baseList) {
    const overrides = loadDemoOverrides();
    return baseList.map((m) => {
      const ov = overrides[m.id] || {};
      return { ...m, ...ov };
    });
  }

  function renderAvatarHtml(member) {
    const photo = normalizeImageUrl(member.photoUrl);
    if (photo) {
      return `<img src="${escapeHtml(photo)}" alt="${escapeHtml(member.name)}" loading="lazy" onerror="this.remove();" />`;
    }
    return escapeHtml(getThaiInitial(member.name));
  }

  function populateSelectOptions() {
    const regions = REGION_ORDER.filter((r) =>
      state.members.some((m) => m.region === r)
    );
    const unitTypes = [...new Set(state.members.map((m) => m.unitType))];
    const positions = [...new Set(state.members.map((m) => m.position))].sort((a, b) =>
      a.localeCompare(b, "th")
    );
    const levels = [...new Set(state.members.map((m) => m.level))];
    const provinces = [...new Set(state.members.map((m) => m.province))].sort((a, b) => {
      if (a.startsWith("ส่วนกลาง")) return -1;
      if (b.startsWith("ส่วนกลาง")) return 1;
      return a.localeCompare(b, "th");
    });

    fillSelect(el.regionFilter, regions);
    fillSelect(el.unitTypeFilter, unitTypes);
    fillSelect(el.positionFilter, positions);
    fillSelect(el.levelFilter, levels);
    fillSelect(el.provinceFilter, provinces);
  }

  function fillSelect(selectEl, values) {
    const firstOption = selectEl.options[0].outerHTML;
    selectEl.innerHTML =
      firstOption +
      values.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  }

  function updateHeroStats() {
    const total = state.members.length;
    const central = state.members.filter((m) => m.unitType === "ส่วนกลาง").length;
    const regional = total - central;
    const provSet = new Set(
      state.members.filter((m) => m.unitType !== "ส่วนกลาง").map((m) => m.province)
    );
    el.statTotal.textContent = total;
    el.statProvinces.textContent = provSet.size;
    el.statCentral.textContent = central;
    el.statRegional.textContent = regional;
  }

  function applyFilters() {
    const q = el.searchInput.value.trim().toLowerCase();
    const region = el.regionFilter.value;
    const unitType = el.unitTypeFilter.value;
    const position = el.positionFilter.value;
    const level = el.levelFilter.value;
    const province = el.provinceFilter.value;
    const sortBy = el.sortSelect.value;

    el.clearSearchBtn.classList.toggle("hidden", q.length === 0);

    let list = state.members.filter((m) => {
      if (region && m.region !== region) return false;
      if (unitType && m.unitType !== unitType) return false;
      if (position && m.position !== position) return false;
      if (level && m.level !== level) return false;
      if (province && m.province !== province) return false;

      if (q) {
        const haystack = [
          String(m.id),
          m.name,
          m.nickname,
          m.position,
          m.level,
          m.organization,
          m.province,
          m.region,
          m.expertise,
          m.group
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "name-asc") {
        return stripThaiPrefix(a.name).localeCompare(stripThaiPrefix(b.name), "th");
      }
      if (sortBy === "province-asc") {
        const pCmp = a.province.localeCompare(b.province, "th");
        return pCmp !== 0 ? pCmp : a.id - b.id;
      }
      return a.id - b.id;
    });

    state.filtered = list;

    const hasFilter =
      q || region || unitType || position || level || province || state.activeQuick !== "all";
    el.resetAllBtn.classList.toggle("hidden", !hasFilter);

    el.resultsSummary.innerHTML = `กำลังแสดง <strong>${list.length}</strong> จาก ${state.members.length} ท่าน`;
    renderDirectory();
  }

  function renderDirectory() {
    if (state.filtered.length === 0) {
      el.directoryContainer.innerHTML = `
        <div class="empty-state">
          <div style="font-size:2.2rem">🔎</div>
          <h3>ไม่พบรายชื่อที่ตรงกับเงื่อนไข</h3>
          <p>ลองปรับคำค้นหาหรือกดปุ่ม “ล้างตัวกรองทั้งหมด” เพื่อดูรายชื่อสมาชิกทั้ง 150 ท่าน</p>
        </div>
      `;
      return;
    }

    if (state.view === "cards") {
      renderCardsView();
    } else if (state.view === "table") {
      renderTableView();
    } else {
      renderNetworkView();
    }
  }

  function renderCardsView() {
    const html = state.filtered
      .map((m) => {
        const isSenior = m.level === "ชำนาญการพิเศษ" || m.position === "ผู้อำนวยการศูนย์";
        const nicknameHtml = m.nickname
          ? `<p class="card-nickname">ชื่อเล่น: ${escapeHtml(m.nickname)}</p>`
          : "";
        return `
          <article class="member-card" data-member-id="${m.id}" tabindex="0" role="button" aria-label="ดูข้อมูล ${escapeHtml(m.name)}">
            <div class="card-top">
              <div class="avatar" style="background:${getAvatarColor(m.id)}">${renderAvatarHtml(m)}</div>
              <div class="card-meta">
                <span class="card-number">${formatMemberNo(m.id)}</span>
                <h3 class="card-name">${escapeHtml(m.name)}</h3>
                ${nicknameHtml}
              </div>
            </div>

            <div class="card-role">
              <span class="pill pill-pos">${escapeHtml(m.position)}</span>
              <span class="pill pill-lvl ${isSenior ? "senior" : ""}">${escapeHtml(m.level)}</span>
            </div>

            <div class="card-org">
              <strong>สังกัด:</strong> ${escapeHtml(m.organization)}
            </div>

            <div class="card-footer">
              <span class="region-tag">${escapeHtml(m.region)}</span>
              <span class="card-action-hint">ดูนามบัตร →</span>
            </div>
          </article>
        `;
      })
      .join("");

    el.directoryContainer.innerHTML = `<div class="cards-grid">${html}</div>`;
  }

  function renderTableView() {
    const rows = state.filtered
      .map(
        (m) => `
        <tr data-member-id="${m.id}" tabindex="0">
          <td><strong>${formatMemberNo(m.id)}</strong></td>
          <td>
            <strong>${escapeHtml(m.name)}</strong>
            ${m.nickname ? `<br><small style="color:#166534">(${escapeHtml(m.nickname)})</small>` : ""}
          </td>
          <td>${escapeHtml(m.position)}</td>
          <td>${escapeHtml(m.level)}</td>
          <td>${escapeHtml(m.organization)}</td>
          <td><span class="region-tag">${escapeHtml(m.region)}</span></td>
        </tr>
      `
      )
      .join("");

    el.directoryContainer.innerHTML = `
      <div class="table-wrap">
        <table class="directory-table">
          <thead>
            <tr>
              <th>ลำดับ</th>
              <th>ชื่อ - สกุล</th>
              <th>ตำแหน่ง</th>
              <th>ระดับ</th>
              <th>จังหวัด / กอง / สำนัก</th>
              <th>ภูมิภาค</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderNetworkView() {
    const groupsHtml = REGION_ORDER.map((regionName) => {
      const items = state.filtered.filter((m) => m.region === regionName);
      if (items.length === 0) return "";
      const cards = items
        .map(
          (m) => `
          <div class="network-item" data-member-id="${m.id}" tabindex="0" role="button">
            <div class="avatar" style="background:${getAvatarColor(m.id)}">${renderAvatarHtml(m)}</div>
            <div style="min-width:0">
              <div style="font-size:0.75rem;color:#b45309;font-weight:700">${formatMemberNo(m.id)} • ${escapeHtml(m.province)}</div>
              <div style="font-weight:600;font-size:0.94rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(m.name)}</div>
              <div style="font-size:0.8rem;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(m.position)} (${escapeHtml(m.level)})</div>
            </div>
          </div>
        `
        )
        .join("");

      return `
        <div class="network-group-card">
          <div class="network-group-header">
            <h3>${escapeHtml(regionName)}</h3>
            <span class="network-count">${items.length} ท่าน</span>
          </div>
          <div class="network-list">${cards}</div>
        </div>
      `;
    }).join("");

    el.directoryContainer.innerHTML = `<div class="network-groups">${groupsHtml}</div>`;
  }

  function openMemberModal(id) {
    const member = state.members.find((m) => m.id === id);
    if (!member) return;
    state.selectedMemberId = id;

    el.modalAvatar.style.background = getAvatarColor(member.id);
    el.modalAvatar.innerHTML = renderAvatarHtml(member);
    el.modalMemberId.textContent = `ลำดับที่ ${member.id}`;
    el.modalMemberRegion.textContent = member.region;

    if (member.group) {
      el.modalMemberGroup.textContent = member.group;
      el.modalMemberGroup.classList.remove("hidden");
    } else {
      el.modalMemberGroup.classList.add("hidden");
    }

    el.modalMemberName.textContent = member.name;
    if (member.nickname) {
      el.modalMemberNickname.textContent = `ชื่อเล่น: ${member.nickname}`;
      el.modalMemberNickname.classList.remove("hidden");
    } else {
      el.modalMemberNickname.classList.add("hidden");
    }

    el.modalMemberRole.textContent = `${member.position} (ระดับ: ${member.level})`;
    el.modalOrg.textContent = member.organization;
    el.modalProvince.textContent = member.province;
    el.modalUnitType.textContent = member.unitType;

    if (member.expertise) {
      el.modalExpertise.textContent = member.expertise;
      el.modalExpertise.classList.remove("muted");
    } else {
      el.modalExpertise.textContent = "ยังไม่ได้กรอก (รออัปเดตจาก Google Form)";
      el.modalExpertise.classList.add("muted");
    }

    if (member.motto) {
      el.modalMotto.textContent = `“${member.motto}”`;
      el.modalMottoWrap.classList.remove("hidden");
    } else {
      el.modalMottoWrap.classList.add("hidden");
    }

    if (member.phone) {
      el.modalCallBtn.href = `tel:${member.phone.replace(/[^0-9+]/g, "")}`;
      el.modalCallBtn.textContent = `📞 โทร ${member.phone}`;
      el.modalCallBtn.classList.remove("disabled");
      el.modalCallBtn.setAttribute("aria-disabled", "false");
    } else {
      el.modalCallBtn.href = "#";
      el.modalCallBtn.textContent = "📞 โทรออก (รอข้อมูล)";
      el.modalCallBtn.classList.add("disabled");
      el.modalCallBtn.setAttribute("aria-disabled", "true");
    }

    if (member.lineId) {
      el.modalCopyLineBtn.disabled = false;
      el.modalCopyLineBtn.textContent = `💬 คัดลอก LINE: ${member.lineId}`;
    } else {
      el.modalCopyLineBtn.disabled = true;
      el.modalCopyLineBtn.textContent = "💬 LINE: รอข้อมูล";
    }

    // Fill demo form inputs
    el.demoEditForm.nickname.value = member.nickname || "";
    el.demoEditForm.group.value = member.group || "";
    el.demoEditForm.phone.value = member.phone || "";
    el.demoEditForm.lineId.value = member.lineId || "";
    el.demoEditForm.email.value = member.email || "";
    el.demoEditForm.photoUrl.value = member.photoUrl || "";
    el.demoEditForm.expertise.value = member.expertise || "";
    el.demoEditForm.motto.value = member.motto || "";
    el.demoEditDetails.open = false;

    el.memberModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeMemberModal() {
    el.memberModal.classList.add("hidden");
    document.body.style.overflow = "";
    state.selectedMemberId = null;
  }

  function downloadVCard(member) {
    const cleanPhone = (member.phone || "").trim();
    const lines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${member.name}${member.nickname ? " (" + member.nickname + ")" : ""}`,
      `ORG:${member.organization}`,
      `TITLE:${member.position} ${member.level}`,
      cleanPhone ? `TEL;TYPE=CELL:${cleanPhone}` : "",
      member.email ? `EMAIL:${member.email}` : "",
      `NOTE:เสือส่งเสริม รุ่นที่ 2 (ลำดับที่ ${member.id}) | ${member.region}${member.lineId ? " | LINE: " + member.lineId : ""}`,
      "END:VCARD"
    ]
      .filter(Boolean)
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + lines], { type: "text/vcard;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sua-songserm-gen2-${String(member.id).padStart(3, "0")}.vcf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportFilteredCsv() {
    const headers = [
      "ลำดับ",
      "ชื่อ-สกุล",
      "ชื่อเล่น",
      "ตำแหน่ง",
      "ระดับ",
      "จังหวัด/กอง/สำนัก",
      "ภูมิภาค",
      "เบอร์โทร",
      "LINE ID",
      "ความเชี่ยวชาญ"
    ];
    const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = state.filtered.map((m) =>
      [
        m.id,
        m.name,
        m.nickname,
        m.position,
        m.level,
        m.organization,
        m.region,
        m.phone,
        m.lineId,
        m.expertise
      ]
        .map(escapeCsv)
        .join(",")
    );

    const csv = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sua-songserm-gen2-directory.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function parseCsvText(text) {
    const rows = [];
    let row = [];
    let cur = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cur);
          cur = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cur);
          rows.push(row);
          row = [];
          cur = "";
          i++;
        } else if (ch === "\n") {
          row.push(cur);
          rows.push(row);
          row = [];
          cur = "";
        } else {
          cur += ch;
        }
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      rows.push(row);
    }
    return rows;
  }

  async function trySyncGoogleSheet() {
    const csvUrl = (window.COHORT_CONFIG && window.COHORT_CONFIG.googleSheetCsvUrl) || "";
    if (!csvUrl) return;

    el.sheetSyncStatus.textContent = "กำลังซิงก์ข้อมูลจาก Google Sheets...";
    try {
      const res = await fetch(csvUrl);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const text = await res.text();
      const rows = parseCsvText(text);
      if (rows.length < 2) return;

      const headers = rows[0].map((h) => h.trim());
      const findCol = (keywords) =>
        headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));

      const colMemberPick = findCol(["เลือกรายชื่อ", "ลำดับ", "id"]);
      const colNickname = findCol(["ชื่อเล่น"]);
      const colPhone = findCol(["เบอร์โทร", "โทรศัพท์"]);
      const colLine = findCol(["LINE"]);
      const colEmail = findCol(["อีเมล", "Email"]);
      const colExpertise = findCol(["ความเชี่ยวชาญ", "ภารกิจ"]);
      const colMotto = findCol(["คติประจำใจ"]);
      const colGroup = findCol(["กลุ่ม"]);
      const colPhoto = findCol(["รูปถ่าย", "photo"]);

      let updatedCount = 0;
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const rawPick = colMemberPick >= 0 ? (r[colMemberPick] || "").trim() : "";
        const idMatch = rawPick.match(/^(\d+)/);
        if (!idMatch) continue;
        const id = parseInt(idMatch[1], 10);
        const target = state.members.find((m) => m.id === id);
        if (!target) continue;

        if (colNickname >= 0 && r[colNickname]) target.nickname = r[colNickname].trim();
        if (colPhone >= 0 && r[colPhone]) target.phone = r[colPhone].trim();
        if (colLine >= 0 && r[colLine]) target.lineId = r[colLine].trim();
        if (colEmail >= 0 && r[colEmail]) target.email = r[colEmail].trim();
        if (colExpertise >= 0 && r[colExpertise]) target.expertise = r[colExpertise].trim();
        if (colMotto >= 0 && r[colMotto]) target.motto = r[colMotto].trim();
        if (colGroup >= 0 && r[colGroup]) target.group = r[colGroup].trim();
        if (colPhoto >= 0 && r[colPhoto]) target.photoUrl = r[colPhoto].trim();
        updatedCount++;
      }

      el.sheetSyncStatus.textContent = `ซิงก์ Google Sheets สำเร็จ (อัปเดต ${updatedCount} ท่าน)`;
      applyFilters();
    } catch {
      el.sheetSyncStatus.textContent = "ไม่สามารถดึง Google Sheets ได้ (แสดงข้อมูลตั้งต้น)";
    }
  }

  function applyQuickFilter(type) {
    state.activeQuick = type;
    document.querySelectorAll(".chip[data-quick]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.quick === type);
    });

    el.regionFilter.value = "";
    el.unitTypeFilter.value = "";
    el.positionFilter.value = "";
    el.levelFilter.value = "";
    el.provinceFilter.value = "";

    if (type === "central") el.unitTypeFilter.value = "ส่วนกลาง";
    else if (type === "ssk") el.unitTypeFilter.value = "สสก. เขต";
    else if (type === "center") el.unitTypeFilter.value = "ศูนย์ส่งเสริม/ศูนย์ปฏิบัติการ";
    else if (type === "kaset-amphoe") el.positionFilter.value = "เกษตรอำเภอ";
    else if (type === "senior") el.levelFilter.value = "ชำนาญการพิเศษ";

    applyFilters();
  }

  function resetAllFilters() {
    el.searchInput.value = "";
    el.sortSelect.value = "id-asc";
    applyQuickFilter("all");
  }

  function setupPasscode() {
    const cfg = window.COHORT_CONFIG || {};
    const unlocked = sessionStorage.getItem(PASSCODE_SESSION_KEY) === "1";
    if (cfg.enablePasscode && !unlocked) {
      el.passcodeOverlay.classList.remove("hidden");
    }

    el.passcodeForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const expected = cfg.passcode || "TIGER2570";
      if (el.passcodeInput.value.trim() === expected) {
        sessionStorage.setItem(PASSCODE_SESSION_KEY, "1");
        el.passcodeOverlay.classList.add("hidden");
        el.passcodeError.classList.add("hidden");
        el.passcodeInput.value = "";
      } else {
        el.passcodeError.classList.remove("hidden");
      }
    });

    el.togglePasscodePreviewBtn.addEventListener("click", () => {
      const expected = (window.COHORT_CONFIG && window.COHORT_CONFIG.passcode) || "TIGER2570";
      el.passcodeInput.placeholder = `รหัสทดสอบ: ${expected}`;
      el.passcodeError.classList.add("hidden");
      el.passcodeOverlay.classList.remove("hidden");
      el.passcodeInput.focus();
    });
  }

  function bindEvents() {
    el.searchInput.addEventListener("input", applyFilters);
    el.clearSearchBtn.addEventListener("click", () => {
      el.searchInput.value = "";
      applyFilters();
      el.searchInput.focus();
    });

    [
      el.regionFilter,
      el.unitTypeFilter,
      el.positionFilter,
      el.levelFilter,
      el.provinceFilter,
      el.sortSelect
    ].forEach((select) => {
      select.addEventListener("change", () => {
        state.activeQuick = "custom";
        document.querySelectorAll(".chip[data-quick]").forEach((btn) => btn.classList.remove("active"));
        applyFilters();
      });
    });

    document.querySelectorAll(".view-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.view = btn.dataset.view;
        renderDirectory();
      });
    });

    document.querySelectorAll(".chip[data-quick]").forEach((btn) => {
      btn.addEventListener("click", () => applyQuickFilter(btn.dataset.quick));
    });

    el.resetAllBtn.addEventListener("click", resetAllFilters);
    el.exportCsvBtn.addEventListener("click", exportFilteredCsv);

    // Delegate click / Enter on cards, rows, network items
    el.directoryContainer.addEventListener("click", (e) => {
      const card = e.target.closest("[data-member-id]");
      if (card) {
        openMemberModal(parseInt(card.dataset.memberId, 10));
      }
    });

    el.directoryContainer.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const card = e.target.closest("[data-member-id]");
        if (card) {
          e.preventDefault();
          openMemberModal(parseInt(card.dataset.memberId, 10));
        }
      }
    });

    el.closeModalBtn.addEventListener("click", closeMemberModal);
    el.memberModal.addEventListener("click", (e) => {
      if (e.target === el.memberModal) closeMemberModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.memberModal.classList.contains("hidden")) {
        closeMemberModal();
      }
    });

    el.modalVcardBtn.addEventListener("click", () => {
      const m = state.members.find((x) => x.id === state.selectedMemberId);
      if (m) downloadVCard(m);
    });

    el.modalCopyLineBtn.addEventListener("click", async () => {
      const m = state.members.find((x) => x.id === state.selectedMemberId);
      if (!m || !m.lineId) return;
      try {
        await navigator.clipboard.writeText(m.lineId);
        el.modalCopyLineBtn.textContent = `✓ คัดลอกแล้ว: ${m.lineId}`;
      } catch {
        alert("LINE ID: " + m.lineId);
      }
    });

    el.demoEditForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!state.selectedMemberId) return;
      const overrides = loadDemoOverrides();
      overrides[state.selectedMemberId] = {
        nickname: el.demoEditForm.nickname.value.trim(),
        group: el.demoEditForm.group.value.trim(),
        phone: el.demoEditForm.phone.value.trim(),
        lineId: el.demoEditForm.lineId.value.trim(),
        email: el.demoEditForm.email.value.trim(),
        photoUrl: el.demoEditForm.photoUrl.value.trim(),
        expertise: el.demoEditForm.expertise.value.trim(),
        motto: el.demoEditForm.motto.value.trim()
      };
      saveDemoOverrides(overrides);
      state.members = buildMembersWithOverrides(window.MEMBERS_DATA || []);
      applyFilters();
      openMemberModal(state.selectedMemberId);
    });

    el.clearDemoEditBtn.addEventListener("click", () => {
      if (!state.selectedMemberId) return;
      const overrides = loadDemoOverrides();
      delete overrides[state.selectedMemberId];
      saveDemoOverrides(overrides);
      state.members = buildMembersWithOverrides(window.MEMBERS_DATA || []);
      applyFilters();
      openMemberModal(state.selectedMemberId);
    });
  }

  function init() {
    state.members = buildMembersWithOverrides(window.MEMBERS_DATA || []);
    updateHeroStats();
    populateSelectOptions();
    bindEvents();
    setupPasscode();
    applyFilters();
    trySyncGoogleSheet();
  }

  init();
})();
