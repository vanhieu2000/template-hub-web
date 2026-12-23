(function () {
  var PAGE_STEP = 48;
  var state = {
    templates: [],
    sources: [],
    hosting: { note: "", groups: [] },
    favorites: loadFavorites(),
    tab: "gallery",
    chip: "all",
    visibleCount: PAGE_STEP,
    q: "",
    category: "",
    tech: "",
    source: "",
    downloadType: "",
    license: "",
    sort: "default"
  };

  var $ = function (id) { return document.getElementById(id); };
  var toastTimer = null;

  function loadFavorites() {
    try { return JSON.parse(localStorage.getItem("th_web_favs") || "[]"); }
    catch (e) { return []; }
  }
  function saveFavorites() {
    try { localStorage.setItem("th_web_favs", JSON.stringify(state.favorites)); } catch (e) {}
    $("favCount").textContent = String(state.favorites.length);
  }
  function isFav(id) { return state.favorites.indexOf(id) !== -1; }
  function toggleFav(id) {
    var idx = state.favorites.indexOf(id);
    if (idx === -1) { state.favorites.push(id); toast("Đã lưu vào Yêu thích"); }
    else { state.favorites.splice(idx, 1); toast("Đã bỏ khỏi Yêu thích"); }
    saveFavorites();
    renderGallery();
  }

  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(u) {
    if (!u) return "";
    var s = String(u).trim();
    if (s.indexOf("https://") === 0 || s.indexOf("http://") === 0) return s;
    return "";
  }

  function licenseBadge(item) {
    var t = item.licenseType || "Unknown";
    if (t === "OpenSource") return { cls: "badge-green", text: item.spdxId ? item.spdxId : "Open Source" };
    if (t === "FreeCommercialUse") return { cls: "badge-green", text: "Free Commercial" };
    if (t === "AttributionRequired") return { cls: "badge-amber", text: (item.spdxId ? item.spdxId + " · " : "") + "Attribution" };
    if (t === "FreeDownload") return { cls: "badge-blue", text: "Free Download ?" };
    return { cls: "badge-gray", text: "Needs Verification" };
  }

  function downloadInfo(item) {
    var zipUrl = safeUrl(item.downloadUrl);
    var repoUrl = safeUrl(item.repositoryUrl);
    var demoUrl = safeUrl(item.demoUrl);
    var sourceUrl = safeUrl(item.sourceItemUrl) || demoUrl || repoUrl;
    if (zipUrl) return { type: "zip", label: "⬇ Tải ZIP", url: zipUrl, cls: "btn-success" };
    if (repoUrl) return { type: "git", label: "Mở GitHub", url: repoUrl, cls: "btn-primary" };
    return { type: "manual", label: "Trang tải gốc", url: sourceUrl, cls: "btn-outline" };
  }

  function fillSelect(selectId, values, defaultLabel) {
    var sel = $(selectId);
    var unique = Array.from(new Set(values.filter(Boolean))).sort();
    sel.innerHTML = '<option value="">' + esc(defaultLabel) + "</option>" +
      unique.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + "</option>"; }).join("");
  }

  function getFiltered() {
    var q = state.q.trim().toLowerCase();
    var list = state.templates.filter(function (item) {
      if (state.tab === "favorites" && !isFav(item.id)) return false;
      if (state.chip === "zip" && downloadInfo(item).type !== "zip") return false;
      if (state.chip === "wordpress" && item.technology !== "WordPress") return false;
      if (state.chip === "html" && item.technology !== "HTML/CSS/JS" && item.technology !== "Bootstrap") return false;
      if (state.chip === "ecommerce" && item.category !== "E-commerce") return false;
      if (state.chip === "admin" && item.category !== "Admin Dashboard") return false;
      if (state.chip === "business" && item.category !== "Corporate") return false;
      if (state.chip === "saas" && item.category !== "SaaS" && item.category !== "Landing Page") return false;
      if (state.chip === "hospitality" && item.category !== "Restaurant" && item.category !== "Hotel / Travel") return false;
      if (state.chip === "verticals" && item.category !== "Real Estate" && item.category !== "Education" && item.category !== "Healthcare") return false;
      if (state.chip === "portfolio" && item.category !== "Portfolio" && item.category !== "Blog" && item.category !== "Documentation" && item.category !== "Personal Profile" && item.category !== "News / Magazine") return false;
      if (state.category && item.category !== state.category) return false;
      if (state.tech && item.technology !== state.tech) return false;
      if (state.source && item.source !== state.source) return false;
      if (state.license && item.licenseType !== state.license) return false;
      if (state.downloadType) {
        var dt = downloadInfo(item).type;
        if (state.downloadType === "git" && !item.repositoryUrl) return false;
        if (state.downloadType !== "git" && dt !== state.downloadType) return false;
      }
      if (q) {
        var hay = [item.name, item.description, item.category, item.technology, item.source, item.author, (item.tags || []).join(" ")].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (state.sort === "name") list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    else if (state.sort === "source") list.sort(function (a, b) { return String(a.source).localeCompare(String(b.source)); });
    else if (state.sort === "stars") list.sort(function (a, b) { return (Number(b.stars) || 0) - (Number(a.stars) || 0); });
    else if (state.sort === "zip") {
      list.sort(function (a, b) {
        var az = downloadInfo(a).type === "zip" ? 0 : 1;
        var bz = downloadInfo(b).type === "zip" ? 0 : 1;
        return az - bz;
      });
    }
    return list;
  }

  function renderGallery() {
    var list = getFiltered();
    var shown = list.slice(0, state.visibleCount);
    $("resultsCount").textContent = "Đang hiện " + shown.length + " / " + list.length + " template";
    var grid = $("cardsGrid");
    var empty = $("emptyState");
    var moreWrap = $("loadMoreWrap");

    if (list.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
      if (moreWrap) moreWrap.hidden = true;
      return;
    }
    empty.hidden = true;
    if (moreWrap) {
      var remaining = list.length - shown.length;
      moreWrap.hidden = remaining <= 0;
      if (remaining > 0) $("loadMoreBtn").textContent = "Xem thêm " + Math.min(PAGE_STEP, remaining) + " mẫu (còn " + remaining + ")";
    }

    grid.innerHTML = shown.map(function (item) {
      var lic = licenseBadge(item);
      var dl = downloadInfo(item);
      var thumb = safeUrl(item.thumbnailUrl);
      var demo = safeUrl(item.demoUrl) || safeUrl(item.sourceItemUrl);
      var fav = isFav(item.id);
      var initials = String(item.name || "TH").slice(0, 2).toUpperCase();

      return (
        '<article class="tpl-card">' +
          '<div class="tpl-thumb" data-open="' + esc(item.id) + '">' +
            (thumb
              ? '<img src="' + esc(thumb) + '" alt="' + esc(item.name) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\';" /><div class="thumb-placeholder" style="display:none">' + esc(initials) + "</div>"
              : '<div class="thumb-placeholder">' + esc(initials) + "</div>") +
            '<button type="button" class="fav-float' + (fav ? " active" : "") + '" data-fav="' + esc(item.id) + '" aria-label="Yêu thích">' + (fav ? "★" : "☆") + "</button>" +
          "</div>" +
          '<div class="tpl-body">' +
            '<h3 class="tpl-title" data-open="' + esc(item.id) + '">' + esc(item.name) + "</h3>" +
            '<div class="tpl-meta">' + esc(item.category) + " · " + esc(item.technology) + " · " + esc(item.source) + "</div>" +
            '<p class="tpl-desc">' + esc(item.description || "Bấm xem chi tiết để mở demo, kiểm tra giấy phép và tải source code.") + "</p>" +
            '<div class="badge-row">' +
              '<span class="badge ' + lic.cls + '">' + esc(lic.text) + "</span>" +
              (dl.type === "zip" ? '<span class="badge badge-blue">ZIP trực tiếp</span>' : '<span class="badge badge-gray">Trang gốc</span>') +
              (item.stars ? '<span class="badge badge-gray">★ ' + Number(item.stars).toLocaleString() + "</span>" : "") +
            "</div>" +
            '<div class="tpl-actions">' +
              (demo ? '<a class="btn btn-outline" href="' + esc(demo) + '" target="_blank" rel="noopener noreferrer">Xem Demo</a>' : "") +
              (dl.url ? '<a class="btn ' + dl.cls + '" href="' + esc(dl.url) + '" target="_blank" rel="noopener noreferrer">' + esc(dl.label) + "</a>" : "") +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    grid.querySelectorAll("[data-open]").forEach(function (el) {
      el.addEventListener("click", function () { openModal(el.getAttribute("data-open")); });
    });
    grid.querySelectorAll("[data-fav]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        toggleFav(el.getAttribute("data-fav"));
      });
    });
  }

  function renderSources() {
    $("sourcesGrid").innerHTML = state.sources.map(function (s) {
      return (
        '<article class="source-card">' +
          '<div class="badge-row"><span class="badge badge-blue">' + esc(s.method) + '</span><span class="badge ' + (s.directZip ? "badge-green" : "badge-amber") + '">' + esc(s.downloadMode) + "</span></div>" +
          "<h3>" + esc(s.name) + "</h3>" +
          "<p>" + esc(s.note) + "</p>" +
          '<div class="tpl-meta">License: ' + esc(s.licenseSummary) + "</div>" +
          '<a class="btn btn-outline btn-sm" href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener noreferrer">Mở website nguồn ↗</a>' +
        "</article>"
      );
    }).join("");
  }

  function renderHosting() {
    if (state.hosting.note) $("hostingNote").textContent = state.hosting.note;
    $("hostingGroups").innerHTML = (state.hosting.groups || []).map(function (g) {
      return (
        '<div class="hosting-group">' +
          "<h3>" + esc(g.title) + "</h3>" +
          '<p class="group-desc">' + esc(g.desc) + "</p>" +
          '<div class="sources-grid">' +
            (g.items || []).map(function (it) {
              return (
                '<article class="source-card">' +
                  '<div class="badge-row"><span class="badge ' + esc(it.badgeCls || "badge-blue") + '">' + esc(it.badge) + "</span></div>" +
                  "<h3>" + esc(it.name) + "</h3>" +
                  '<div class="hosting-price">' + esc(it.price) + "</div>" +
                  "<p><strong>Phù hợp:</strong> " + esc(it.bestFor) + "</p>" +
                  '<div class="tpl-meta"><strong>Ưu điểm:</strong> ' + esc(it.pros) + "</div>" +
                  '<a class="btn btn-primary btn-sm" href="' + esc(safeUrl(it.url)) + '" target="_blank" rel="noopener noreferrer">Mở trang đăng ký ↗</a>' +
                "</article>"
              );
            }).join("") +
          "</div>" +
        "</div>"
      );
    }).join("");
  }

  function buildPublishHint(item) {
    var tech = String(item.technology || "");
    if (tech === "WordPress") {
      return '<strong>Cách tinh chỉnh &amp; Publish (WordPress)</strong>Tải file <code>.zip</code> → nên tạo <b>Child Theme</b> (sửa CSS/màu/layout mà không mất khi update theme gốc) → <b>WP Admin → Giao diện → Themes → Upload Theme</b>. Gợi ý host VN: <a href="https://azdigi.com/" target="_blank" rel="noopener">AZDIGI</a>, <a href="https://tino.vn/" target="_blank" rel="noopener">TinoHost</a>, <a href="https://inet.vn/hosting" target="_blank" rel="noopener">iNET</a>.';
    }
    if (tech === "React" || tech === "Next.js" || tech === "Vue" || tech === "Angular" || tech === "Astro") {
      return '<strong>Cách tinh chỉnh &amp; Publish (' + esc(tech) + ')</strong>Tải ZIP hoặc <code>git clone</code> → chạy <code>npm install</code> → sửa nội dung → <code>npm run build</code> → deploy miễn phí lên <a href="https://pages.cloudflare.com/" target="_blank" rel="noopener">Cloudflare Pages</a> (băng thông ∞) hoặc <a href="https://www.netlify.com/" target="_blank" rel="noopener">Netlify</a> rồi trỏ domain.';
    }
    return '<strong>Cách tinh chỉnh &amp; Publish (HTML / Bootstrap / Static)</strong>Tải ZIP → giải nén sửa chữ, ảnh, màu → up thẳng vào <code>public_html</code> trên cPanel/DirectAdmin, hoặc kéo-thả lên <a href="https://pages.cloudflare.com/" target="_blank" rel="noopener">Cloudflare Pages</a> / <a href="https://www.netlify.com/" target="_blank" rel="noopener">Netlify Drop</a> miễn phí SSL.';
  }

  function openModal(id) {
    var item = state.templates.find(function (t) { return String(t.id) === String(id); });
    if (!item) return;
    var lic = licenseBadge(item);
    var dl = downloadInfo(item);
    var thumb = safeUrl(item.thumbnailUrl);
    var demo = safeUrl(item.demoUrl);
    var repo = safeUrl(item.repositoryUrl);

    var img = $("mThumb");
    var fb = $("mThumbFallback");
    if (thumb) {
      img.src = thumb;
      img.alt = item.name;
      img.style.display = "block";
      fb.hidden = true;
      img.onerror = function () { img.style.display = "none"; fb.hidden = false; fb.textContent = item.name; };
    } else {
      img.style.display = "none";
      fb.hidden = false;
      fb.textContent = item.name;
    }

    $("mBadges").innerHTML =
      '<span class="badge badge-blue">' + esc(item.category) + "</span>" +
      '<span class="badge badge-gray">' + esc(item.technology) + "</span>" +
      '<span class="badge ' + lic.cls + '">' + esc(lic.text) + "</span>";
    $("mTitle").textContent = item.name;
    $("mMeta").textContent = "Nguồn: " + item.source + (item.author ? " · Tác giả: " + item.author : "") + (item.lastUpdated ? " · Cập nhật: " + item.lastUpdated : "");
    $("mDesc").textContent = item.description || "Chưa có mô tả chi tiết từ nguồn.";

    var warn = item.attributionRequired === true
      ? "⚠️ Bắt buộc ghi công / giữ link tác giả ở footer. "
      : (item.licenseType === "OpenSource" ? "✓ Mã nguồn mở — vẫn cần giữ copyright header trong source & kiểm tra ảnh/font bên thứ ba. " : "ℹ️ Vui lòng mở trang gốc kiểm tra điều khoản trước khi dùng thương mại. ");
    $("mLicenseBox").textContent = warn + (item.licenseNote || "");
    $("mPublishBox").innerHTML = buildPublishHint(item);

    var actions = "";
    if (dl.url) actions += '<a class="btn ' + dl.cls + '" href="' + esc(dl.url) + '" target="_blank" rel="noopener noreferrer">' + esc(dl.label) + "</a>";
    if (demo) actions += '<a class="btn btn-primary" href="' + esc(demo) + '" target="_blank" rel="noopener noreferrer">Mở Live Demo ↗</a>';
    if (repo && repo !== dl.url) actions += '<a class="btn btn-outline" href="' + esc(repo) + '" target="_blank" rel="noopener noreferrer">GitHub Repo ↗</a>';
    actions += '<button type="button" class="btn btn-outline" id="mFavBtn">' + (isFav(item.id) ? "★ Đã thích" : "☆ Yêu thích") + "</button>";
    $("mActions").innerHTML = actions;

    $("mFavBtn").addEventListener("click", function () {
      toggleFav(item.id);
      $("mFavBtn").textContent = isFav(item.id) ? "★ Đã thích" : "☆ Yêu thích";
    });

    if (repo) {
      $("mCloneBox").hidden = false;
      $("mCloneCmd").textContent = "git clone --depth 1 " + repo;
    } else {
      $("mCloneBox").hidden = true;
    }

    $("mTags").innerHTML = (item.tags || []).slice(0, 10).map(function (tg) {
      return '<span class="tag">#' + esc(tg) + "</span>";
    }).join("");

    $("detailModal").hidden = false;
  }

  function switchTab(tab) {
    state.tab = tab;
    ["tabGallery", "tabFavorites", "tabSources", "tabHosting"].forEach(function (id) { $(id).classList.remove("active"); });
    $("gallerySection").hidden = true;
    $("sourcesSection").hidden = true;
    $("hostingSection").hidden = true;

    if (tab === "sources") {
      $("tabSources").classList.add("active");
      $("sourcesSection").hidden = false;
      renderSources();
    } else if (tab === "hosting") {
      $("tabHosting").classList.add("active");
      $("hostingSection").hidden = false;
      renderHosting();
    } else {
      $(tab === "favorites" ? "tabFavorites" : "tabGallery").classList.add("active");
      $("gallerySection").hidden = false;
      renderGallery();
    }
  }

  // Bind UI events
  $("tabGallery").addEventListener("click", function () { switchTab("gallery"); });
  $("tabFavorites").addEventListener("click", function () { switchTab("favorites"); });
  $("tabSources").addEventListener("click", function () { switchTab("sources"); });
  $("tabHosting").addEventListener("click", function () { switchTab("hosting"); });
  $("homeLink").addEventListener("click", function (e) { e.preventDefault(); switchTab("gallery"); });

  $("searchInput").addEventListener("input", function (e) { state.q = e.target.value; state.visibleCount = PAGE_STEP; renderGallery(); });
  $("filterCategory").addEventListener("change", function (e) { state.category = e.target.value; state.visibleCount = PAGE_STEP; renderGallery(); });
  $("filterTech").addEventListener("change", function (e) { state.tech = e.target.value; state.visibleCount = PAGE_STEP; renderGallery(); });
  $("filterSource").addEventListener("change", function (e) { state.source = e.target.value; state.visibleCount = PAGE_STEP; renderGallery(); });
  $("filterDownload").addEventListener("change", function (e) { state.downloadType = e.target.value; state.visibleCount = PAGE_STEP; renderGallery(); });
  $("filterLicense").addEventListener("change", function (e) { state.license = e.target.value; state.visibleCount = PAGE_STEP; renderGallery(); });
  $("sortSelect").addEventListener("change", function (e) { state.sort = e.target.value; renderGallery(); });

  $("quickChips").querySelectorAll(".chip").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $("quickChips").querySelectorAll(".chip").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      state.chip = btn.getAttribute("data-chip");
      state.visibleCount = PAGE_STEP;
      renderGallery();
    });
  });

  $("loadMoreBtn").addEventListener("click", function () {
    state.visibleCount += PAGE_STEP;
    renderGallery();
  });

  $("resetFiltersBtn").addEventListener("click", function () {
    state.q = ""; state.chip = "all"; state.category = ""; state.tech = ""; state.source = ""; state.downloadType = ""; state.license = ""; state.sort = "default"; state.visibleCount = PAGE_STEP;
    $("quickChips").querySelectorAll(".chip").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-chip") === "all"); });
    $("searchInput").value = "";
    ["filterCategory", "filterTech", "filterSource", "filterDownload", "filterLicense"].forEach(function (id) { $(id).value = ""; });
    $("sortSelect").value = "default";
    renderGallery();
  });

  $("themeToggle").addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("th_web_theme", next); } catch (e) {}
  });

  $("modalClose").addEventListener("click", function () { $("detailModal").hidden = true; });
  $("detailModal").addEventListener("click", function (e) { if (e.target === $("detailModal")) $("detailModal").hidden = true; });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") $("detailModal").hidden = true;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("searchInput").focus(); }
  });

  $("copyCloneBtn").addEventListener("click", function () {
    var cmd = $("mCloneCmd").textContent;
    if (navigator.clipboard) navigator.clipboard.writeText(cmd).then(function () { toast("Đã sao chép lệnh git clone!"); });
  });

  $("exportFavBtn").addEventListener("click", function () {
    var favItems = state.templates.filter(function (x) { return isFav(x.id); });
    if (favItems.length === 0) { toast("Chưa có mẫu nào trong Yêu thích."); return; }
    var blob = new Blob([JSON.stringify(favItems, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "template-hub-favorites.json";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Đã tải template-hub-favorites.json");
  });

  // Load real data
  Promise.all([
    fetch("./data/templates.json").then(function (r) { return r.json(); }),
    fetch("./data/sources.json").then(function (r) { return r.json(); }),
    fetch("./data/hosting.json").then(function (r) { return r.json(); }).catch(function () { return { groups: [] }; })
  ]).then(function (res) {
    var tplData = res[0];
    state.templates = tplData.templates || [];
    state.sources = res[1].sources || [];
    state.hosting = res[2] || { groups: [] };

    var zipCount = state.templates.filter(function (x) { return downloadInfo(x).type === "zip"; }).length;
    $("heroStats").textContent = state.templates.length + " template thật từ " + state.sources.length + " nguồn · " + zipCount + " mẫu hỗ trợ tải ZIP trực tiếp.";
    $("updatedAtLabel").textContent = tplData.generatedAt ? "Cập nhật: " + tplData.generatedAt.slice(0, 10) : "";

    fillSelect("filterCategory", state.templates.map(function (x) { return x.category; }), "Tất cả danh mục");
    fillSelect("filterTech", state.templates.map(function (x) { return x.technology; }), "Tất cả công nghệ");
    fillSelect("filterSource", state.templates.map(function (x) { return x.source; }), "Tất cả nguồn");
    saveFavorites();
    renderGallery();
  }).catch(function () {
    $("heroStats").textContent = "Không tải được ./data/templates.json. Hãy mở qua GitHub Pages hoặc HTTP server cục bộ.";
  });
})();
