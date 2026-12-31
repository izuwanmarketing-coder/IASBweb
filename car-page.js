/* ============================================================
   IZUWAN — vehicle detail page v2 (car-page.js)
   Spec §3.2–§3.3: the PDP contract. Sticky right rail on desktop,
   mobile gallery-first, 3-layer price block, grade explainer,
   evidence strip, per-vehicle OG + Product JSON-LD, related rail.
   Spec rows render from data or are omitted — never "Upon request".
   ============================================================ */
(function () {
  "use strict";
  const root = document.getElementById("carDetailRoot");
  if (!root) return;

  const params = new URLSearchParams(location.search);
  const requestedId = params.get("id");
  const requestedSource = params.get("source");
  const fallbackCars = [...(window.inventoryData || [])].map((car, index) => ({
    ...car,
    _sourceIndex: index,
    _fallbackIndex: index
  }));
  const { renderCard, money, safeText, statusInfo } = window.IASBCards;

  const hasValidPrice = window.IASBCards.hasValidPrice;
  const mileageText = value => Number(value) > 0
    ? `${Math.round(Number(value)).toLocaleString("en-MY")} km`
    : "";

  const usableDescription = value => {
    const text = String(value || "").trim();
    if (!text || /^(?:tba|n\/?a|na|null|none|pending|-+)$/i.test(text)) return "";
    return text;
  };

  function formatUpdated(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric" });
  }

  function stockDateLabel(car) {
    // Sheet updated_at is generated at fetch time, not a stock verification date.
    if (car.inventory_source === "google-sheet") {
      const match = /^PRICELIST (\d{2}\.\d{2}\.\d{4})$/.exec(car.campaign_tag || "");
      return match ? "Senarai harga " + match[1] : "";
    }
    const date = formatUpdated(car.updated_at || car.created_at);
    return date ? "Dikemas kini " + date : "";
  }

  function photosFor(car) {
    const urls = [];
    if (car.image_url) urls.push(car.image_url);
    (car.gallery_urls || []).forEach(url => url && urls.push(url));
    return [...new Set(urls)];
  }

  function findCar(managedCars) {
    const list = (managedCars || []).map((car, index) => ({ ...car, _sourceIndex: car._sourceIndex ?? index }));
    if (requestedId) {
      const managed = list.find(car => String(car.id) === String(requestedId));
      // Old links can predate assignment of a managed ID. Never match on model or position.
      if (!managed && requestedId.startsWith("sheet:") && requestedId.length > 6) {
        const matches = list.filter(car => /^\d+$/.test(String(car.id)) &&
          car.chassis_no && "sheet:" + String(car.chassis_no).replace(/\s+/g, "").toUpperCase() === requestedId);
        if (matches.length === 1) return { car: matches[0], allCars: list };
      }
      return { car: managed || null, allCars: list };
    }
    if (requestedSource !== null && requestedSource !== "") {
      const fallback = fallbackCars[Number(requestedSource)] || list[Number(requestedSource)] || null;
      return { car: fallback, allCars: list.length ? list : fallbackCars };
    }
    return { car: list[0] || fallbackCars[0] || null, allCars: list.length ? list : fallbackCars };
  }

  function paymentEstimate(price, downpayment, years = 9, rate) {
    if (window.IASBSite?.monthlyEstimate) {
      const options = { years };
      if (downpayment !== undefined) options.downpayment = downpayment;
      if (rate !== undefined) options.rate = rate;
      return window.IASBSite.monthlyEstimate(price, options);
    }
    const deposit = downpayment === undefined ? Number(price || 0) * 0.1 : Number(downpayment || 0);
    const effectiveRate = rate === undefined ? 3.2 : Number(rate || 0);
    const principal = Math.max(0, Number(price || 0) - deposit);
    const interest = principal * (effectiveRate / 100) * Number(years || 0);
    return Math.round((principal + interest) / (Number(years || 1) * 12));
  }

  /* Spec rows render only from data (spec §1.3, §3.3) */
  function specRow(label, value, derived) {
    if (value === undefined || value === null || String(value).trim() === "") return "";
    return `<div><span>${safeText(label)}${derived ? ' <i class="spec-derived" title="Dirumuskan daripada kod casis">≈</i>' : ""}</span><strong>${safeText(value)}</strong></div>`;
  }

  function gradeChip(grade) {
    if (!grade) return "";
    return `<button type="button" class="grade-chip" id="gradeChip" aria-haspopup="dialog" title="Bagaimana cara menyemak gred ini?">Gred ${safeText(grade)} <span aria-hidden="true">?</span></button>`;
  }

  function notFound() {
    document.title = "Unit tidak ditemui | Izuwan Automobile";
    document.querySelector('meta[property="og:title"]').content = document.title;
    document.querySelector('meta[property="og:url"]').content = "https://izuwanautomobile.com/inventory";
    root.innerHTML = `<div class="inventory-state">
      <span>STOCK UPDATE</span>
      <h1>Unit tidak ditemui</h1>
      <p>Semak pilihan lain atau hubungi kami untuk menyemak status unit ini.</p>
      <a href="/inventory">Lihat kereta lain</a>
      <a href="${window.IASBSite.whatsappUrl("[Car Detail Page] Hai, saya nak semak availability ready stock terkini Izuwan Automobile.")}" target="_blank" rel="noopener">WhatsApp Izuwan Automobile</a>
    </div>`;
  }

  function renderGallery(photos, title) {
    if (!photos.length) {
      return `<div class="car-detail-placeholder"><span>IA</span><p>Foto unit sedang dikemas kini.<br>Minta set foto sebenar daripada advisor.</p></div>`;
    }
    return `<button class="car-main-image-button" style="position:relative" id="openCarImage" type="button" aria-label="Buka galeri ${safeText(title)} dalam skrin penuh">
        <img class="car-main-image" id="carMainImage" fetchpriority="high" src="${safeText(photos[0])}" alt="${safeText(title)}, gambar 1 daripada ${photos.length}">
        <span class="car-image-expand">Lihat gambar penuh</span>
      </button>
      ${photos.length > 1 ? `<div class="car-thumbs" aria-label="Pilihan gambar">${photos.map((src, index) => `<button type="button" data-car-thumb-index="${index}" aria-pressed="${index === 0}" class="${index === 0 ? "active" : ""}" aria-label="Lihat gambar ${index + 1} daripada ${photos.length}"><img ${index === 0 ? "src" : "data-src"}="${safeText(src)}" alt="" loading="lazy" fetchpriority="low"></button>`).join("")}</div>` : ""}`;
  }

  function storyBlock(car) {
    /* Structured "Kenapa unit ini" — auto-composed from real fields only (spec §3.2). */
    const lines = [];
    const name = `${car.brand || ""} ${car.model || ""}`.trim();
    if (car.grade) lines.push(`Gred yang disenaraikan ialah ${safeText(car.grade)}. Minta laporan lelong untuk menyemak catatan pemeriksa.`);
    if (Number(car.mileage) > 0 && car.year) {
      const age = Math.max(1, new Date().getFullYear() - Number(car.year));
      const perYear = Math.round(Number(car.mileage) / age);
      lines.push(`Odometer ${mileageText(car.mileage)}${car.year ? ` untuk pengeluaran ${safeText(car.year)} (±${perYear.toLocaleString("en-MY")} km setahun)` : ""}.`);
    } else if (Number(car.mileage) > 0) {
      lines.push(`Odometer ${mileageText(car.mileage)}.`);
    }
    const description = usableDescription(car.description);
    if (description) lines.push(safeText(description));
    if (car.location) lines.push(`Unit berada di ${safeText(car.location)} dan viewing boleh diatur bersama advisor.`);
    if (!lines.length) return "";
    return `<div class="car-story"><span class="eyebrow">KENAPA UNIT INI</span><p>${lines.join(" ")}</p></div>`;
  }

  function evidenceStrip(car, title, unitUrl) {
    const auction = car.auction_report
      ? { cls: "verified", tag: "AVAILABLE", text: "Laporan lelongan tersedia untuk semakan bersama advisor." }
      : { cls: "confirm", tag: "PENGESAHAN", text: "Status laporan belum dinyatakan. Minta advisor semak untuk anda." };
    const mileage = car.mileage_verified && mileageText(car.mileage)
      ? { cls: "verified", tag: "VERIFIED", text: `${mileageText(car.mileage)} ditandakan telah disahkan.` }
      : { cls: "confirm", tag: "PENGESAHAN", text: mileageText(car.mileage) ? "Mileage dipaparkan; minta pengesahan advisor." : "Mileage akan disahkan bersama advisor." };
    const grade = car.grade_verified === true && car.grade
      ? { cls: "verified", tag: "VERIFIED", text: `Gred ${car.grade} ditandakan sebagai disahkan dalam rekod unit.` }
      : { cls: "confirm", tag: "PENGESAHAN", text: "Minta laporan lelong dan semak keadaan semasa unit sebelum membayar deposit." };
    return `<section class="car-confidence-strip" aria-label="Bukti keadaan unit">
      <article class="${auction.cls}"><small>${auction.tag}</small><strong>Auction report</strong><span>${safeText(auction.text)}</span></article>
      <article class="${mileage.cls}"><small>${mileage.tag}</small><strong>Mileage</strong><span>${safeText(mileage.text)}</span></article>
      <article class="${grade.cls}"><small>${grade.tag}</small><strong>Grade & condition</strong><span>${safeText(grade.text)}</span></article>
    </section>
    <div class="evidence-cta">
      <a href="${window.IASBSite.whatsappUrl(`[Car Detail Page] Hai, boleh kongsikan laporan lelong untuk ${title}? ${unitUrl}`)}" target="_blank" rel="noopener" data-lead-action="car_sheet_request" data-car-id="${safeText(car.id || "")}" data-car-name="${safeText(title)}">Minta auction sheet melalui WhatsApp</a>
    </div>`;
  }

  function relatedRail(car, allCars) {
    const sameModel = (allCars || []).filter(item => item && item !== car && item.model === car.model && item.id !== car.id);
    const sameType = (allCars || []).filter(item => item && item !== car && item.model !== car.model && item.type === car.type && item.id !== car.id);
    const priceBand = (allCars || []).filter(item => item && item !== car && item.type !== car.type && item.model !== car.model && Math.abs(Number(item.price || 0) - Number(car.price || 0)) <= Number(car.price || 0) * 0.18);
    const similar = [...sameModel, ...sameType, ...priceBand].slice(0, 3);
    if (!similar.length) return "";
    return `<section class="similar-stock">
      <div class="section-heading"><div><span class="eyebrow">PILIHAN BERKAITAN</span><h2>Bandingkan unit seterusnya.</h2></div><a class="section-link" href="/inventory">Lihat semua unit</a></div>
      <div class="similar-grid">${similar.map(item => {
        const href = item.id ? `/car?id=${encodeURIComponent(item.id)}` : `/inventory`;
        const state = statusInfo(item.status);
        const price = hasValidPrice(item.price) ? money(item.price) : "Harga di pengesahan";
        return `<a href="${href}" class="similar-card">
          <b class="stock-status status-${state.key}"><i aria-hidden="true"></i>${safeText(state.label)}</b>
          <h3>${safeText(item.brand)} ${safeText(item.model)}</h3>
          <p>${safeText([item.year, item.grade, item.variant].filter(Boolean).join(" · ") || item.type || "Recond")}</p>
          <strong>${safeText(price)}</strong>
        </a>`;
      }).join("")}</div>
    </section>`;
  }

  let thumbnailObserver;
  function render(car, allCars) {
    thumbnailObserver?.disconnect();
    thumbnailObserver = null;
    document.getElementById("gradeDialog")?.remove();
    document.querySelector(".car-mobile-cta")?.remove();
    document.getElementById("vehicleSchema")?.remove();
    const canonical = document.querySelector('link[rel="canonical"]');
    const stable = Boolean(car && requestedId && car.id);
    if (!stable) canonical?.remove();
    document.querySelector('meta[name="robots"]').content = stable ? "index, follow" : "noindex, follow";
    if (!car) return notFound();
    const origin = "https://izuwanautomobile.com";
    const unitUrl = stable ? origin + "/car?id=" + encodeURIComponent(car.id) : origin + "/inventory";
    if (stable && canonical?.href !== unitUrl) {
      const link = canonical || document.createElement("link");
      link.rel = "canonical";
      link.href = unitUrl;
      if (!canonical) document.head.appendChild(link);
    }
    const detailLine = [car.year, car.grade, car.variant].filter(Boolean).join(" · ") || "Japan reconditioned unit";
    const title = `${car.brand || ""} ${car.model || ""}`.trim() || "Izuwan ready stock";
    const photos = window.IASBCards.mediaUrls(car);
    const validPrice = hasValidPrice(car.price);
    const monthly = validPrice ? paymentEstimate(car.price) : 0;
    const assumptions = window.IASBSite?.financeAssumptions() || { depositPct: 10, years: 9, rate: 3.2 };
    const defaultDownpayment = Math.round((Number(car.price) || 0) * assumptions.depositPct / 100);
    const updated = stockDateLabel(car);
    const state = statusInfo(car.status);
    const whatsappMessage = `[Car Detail Page] Hai, saya berminat dengan ${title}${detailLine ? ` (${detailLine})` : ""}. Boleh share details dan availability terkini? ${unitUrl}`;
    const unitName = [title, car.variant, car.year].filter(Boolean).join(" ");
    const details = [mileageText(car.mileage), car.grade && "Gred " + car.grade].filter(Boolean);
    const description = [unitName, ...details, "Semak status dan harga terkini dengan Izuwan Automobile sebelum lawatan."].join(" · ");
    document.title = unitName + " | Izuwan Automobile";
    document.querySelector('meta[name="description"]').content = description;
    document.querySelector('meta[property="og:title"]').content = document.title;
    document.querySelector('meta[property="og:description"]').content = description;
    document.querySelector('meta[property="og:url"]').content = unitUrl;
    const breadcrumb = document.getElementById("breadcrumbCar");
    if (breadcrumb) breadcrumb.textContent = title;

    /* Per-vehicle OG + Product JSON-LD (spec §3.3 #10) */
    const headImage = photos[0];
    if (headImage) {
      let og = document.querySelector('meta[property="og:image"]');
      if (!og) { og = document.createElement("meta"); og.setAttribute("property", "og:image"); document.head.appendChild(og); }
      og.setAttribute("content", headImage);
    }
    const ldScript = document.createElement("script");
    ldScript.id = "vehicleSchema";
    ldScript.type = "application/ld+json";
    ldScript.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [{
      "@type": "Car",
      url: unitUrl,
      name: unitName,
      brand: { "@type": "Brand", name: car.brand || "" },
      model: car.model || "",
      vehicleModelDate: car.year ? String(car.year) : undefined,
      mileageFromOdometer: Number(car.mileage) > 0 ? { "@type": "QuantitativeValue", value: Number(car.mileage), unitCode: "KMT" } : undefined,
      color: car.exterior_color || undefined,
      vehicleTransmission: car.transmission || undefined,
      image: photos.slice(0, 6),
      offers: validPrice && ["sold", "available"].includes(state.key)
        ? { "@type": "Offer", price: Number(car.price), priceCurrency: "MYR", availability: state.key === "sold" ? "https://schema.org/SoldOut" : "https://schema.org/InStock", itemCondition: "https://schema.org/UsedCondition" }
        : undefined
      }, {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inventory", item: origin + "/inventory" },
          { "@type": "ListItem", position: 2, name: title, item: unitUrl }
        ]
      }]
    });
    if (stable) document.head.appendChild(ldScript);

    const specs = [
      specRow("Year", car.year),
      specRow("Grade", car.grade),
      specRow("Mileage", mileageText(car.mileage)),
      specRow("Variant", car.variant),
      specRow("Engine", car.engine, true),
      specRow("Transmission", car.transmission, true),
      specRow("Exterior", car.exterior_color),
      specRow("Location", car.location),
      specRow("Stock ref", (car.marketing_label || "").replace(/^sheet:/, "") || car.chassis_no),
      specRow("Chassis no", car.chassis_no)
    ].join("");

    root.innerHTML = `<section class="car-detail-shell car-detail-v2">
      <div class="car-detail-media">${renderGallery(photos, title)}</div>
      <article class="car-detail-panel">
        <small class="car-status-line">
          <b class="stock-status status-${state.key}"><i aria-hidden="true"></i>${safeText(state.label)}</b>
          <span>${safeText(car.location || "Izuwan Automobile")}${updated ? ` · ${safeText(updated)}` : ""}</span>
          ${gradeChip(car.grade)}
        </small>
        <h1>${safeText(title)}</h1>
        ${car.variant ? `<p class="car-variant-line">${safeText(car.variant)}</p>` : ""}
        <p class="car-key-facts">${[car.year, mileageText(car.mileage), car.grade ? `Grade ${car.grade}` : ""].filter(Boolean).map(safeText).join(" · ")}</p>
        <div class="car-detail-price">
          <span>${validPrice ? "Anggaran selling price" : "Harga unit"}</span>
          <strong>${validPrice ? money(car.price) : "Harga di pengesahan"}</strong>
          ${validPrice
            ? `<em>± ${money(monthly)}/bulan <b class="tenure">(${assumptions.depositPct}% deposit · ${assumptions.years} tahun · ${assumptions.rate}% p.a. anggaran)</b></em>
               <small class="car-price-note">Anggaran kadar rata. Tertakluk kepada kelulusan bank, CCRIS/CTOS dan dokumen. Insurance dan OTR disahkan bersama advisor.</small>`
            : `<em>Harga belum disahkan. Hubungi advisor untuk harga terkini.</em>`}
          ${validPrice ? `<a class="car-price-calc" href="calculator.html?price=${Number(car.price) || 0}&car=${encodeURIComponent(title)}" data-lead-action="car_calculator" data-car-id="${safeText(car.id || "")}" data-car-name="${safeText(title)}">Ubah anggaran ansuran</a>` : ""}
        </div>
        <div class="car-detail-actions">
          <a href="${window.IASBSite.whatsappUrl(whatsappMessage)}" data-lead-action="car_whatsapp" data-car-id="${safeText(car.id || "")}" data-car-name="${safeText(title)}" target="_blank" rel="noopener">Tanya advisor di WhatsApp</a>
          <a class="outline" href="#viewingForm">Atur viewing</a>
          <a class="ghost" href="/inventory">Kembali ke inventory</a>
        </div>
        <div class="car-spec-grid">${specs}</div>
        <details class="car-description"><summary>Butiran tambahan unit</summary>${storyBlock(car)}</details>
      </article>
    </section>
    <section class="car-detail-tools">
      ${validPrice ? `<form class="payment-estimator" id="paymentEstimator">
        <span class="eyebrow">PAYMENT ESTIMATOR</span>
        <h2>Rancang ansuran anda.</h2>
        <p class="estimator-note">Ubah deposit dan tempoh. Kadar ini anggaran awal, kadar sebenar bergantung kepada bank.</p>
        <div class="form-grid">
          <label>Deposit (RM)<input id="estimateDownpayment" type="number" min="0" max="${Number(car.price)}" value="${defaultDownpayment}"></label>
          <label>Tenure<select id="estimateYears"><option value="5">5 years</option><option value="7">7 years</option><option value="9" selected>9 years</option></select></label>
          <label class="estimator-output-label">Anggaran bulanan<output id="estimateOutput">${money(monthly)}</output></label>
        </div>
        <small class="estimator-disclaimer">Anggaran kadar rata (10%/9 thn/3.2% default). Tertakluk kepada kelulusan bank.</small>
      </form>` : `<div class="payment-estimator" id="paymentEstimator"><span class="eyebrow">PAYMENT ESTIMATOR</span><h2>Harga perlu disahkan dahulu.</h2><p>Hubungi advisor Izuwan untuk selling price terkini sebelum membuat anggaran pembiayaan.</p></div>`}
      <form class="viewing-card" id="viewingForm">
        <span class="eyebrow">VIEWING SLOT</span>
        <h2>Jom lihat sendiri.</h2>
        <p class="estimator-note">Pilih tarikh dan masa. Advisor akan mengesahkan slot dalam waktu operasi. Unit ini di ${safeText(car.location || "showroom kami")}.</p>
        <div class="form-grid">
          <label>Date<input id="viewingDate" type="date"></label>
          <label>Masa pilihan<select id="viewingTime"><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>
        </div>
        <button type="submit">Hantar permintaan viewing</button>
      </form>
    </section>
    ${evidenceStrip(car, title, unitUrl)}
    ${relatedRail(car, allCars)}`;

    try {
      const saved = sessionStorage.getItem("iasb-inventory-return");
      if (saved && /^\/inventory(?:\.html)?(?:\?|$)/.test(saved)) {
        document.querySelectorAll('.breadcrumb-nav a, .car-detail-actions .ghost').forEach(link => {
          link.href = saved;
          link.addEventListener("click", () => { try { sessionStorage.setItem("iasb-restore-inventory", "true"); } catch {} });
        });
      }
    } catch {}

    /* Mobile sticky bar (spec §3.3): two actions, appears after price block */
    const mobileWhatsapp = document.querySelector("[data-mobile-whatsapp]");
    if (mobileWhatsapp) {
      mobileWhatsapp.dataset.whatsappMessage = whatsappMessage;
      mobileWhatsapp.href = window.IASBSite.whatsappUrl(whatsappMessage);
      mobileWhatsapp.setAttribute("aria-label", `Enquire about ${title} on WhatsApp`);
      const label = mobileWhatsapp.querySelector("b");
      if (label) label.textContent = "Enquire";
    }

    const mobileCta = document.createElement("nav");
    mobileCta.className = "car-mobile-cta";
    mobileCta.setAttribute("aria-label", "Tindakan untuk unit ini");
    mobileCta.innerHTML = `<a class="car-mobile-whatsapp" href="${window.IASBSite.whatsappUrl(whatsappMessage)}" target="_blank" rel="noopener">WhatsApp advisor</a><a class="car-mobile-viewing" href="#viewingForm">Atur viewing</a>`;
    document.body.appendChild(mobileCta);
    const priceBlock = root.querySelector(".car-detail-price");
    if (priceBlock && "IntersectionObserver" in window) {
      const ctaObserver = new IntersectionObserver(entries => {
        const entry = entries[0];
        mobileCta.classList.toggle("is-visible", !entry.isIntersecting && entry.boundingClientRect.top < 0);
      }, { threshold: 0 });
      ctaObserver.observe(priceBlock);
    }

    /* Grade explainer dialog (spec §3.5 / §3.11) */
    const gradeChipEl = document.getElementById("gradeChip");
    if (gradeChipEl) {
      gradeChipEl.addEventListener("click", () => {
        let dialog = document.getElementById("gradeDialog");
        if (!dialog) {
          dialog = document.createElement("dialog");
          dialog.id = "gradeDialog";
          dialog.className = "grade-dialog";
          dialog.setAttribute("aria-labelledby", "gradeDialogTitle");
          dialog.innerHTML = `
            <button class="dialog-close" id="gradeDialogClose" style="color:var(--ink);border-color:var(--line);background:var(--paper)" type="button" aria-label="Tutup">×</button>
            <span class="eyebrow">PANDUAN GRED</span>
            <h2 id="gradeDialogTitle">Cara menyemak gred lelong ${safeText(car.grade)}</h2>
            <p>Minta laporan lelong asal untuk unit ini. Semak maksud setiap angka dan huruf mengikut panduan rumah lelong yang mengeluarkan laporan.</p>
            <dl class="grade-scale">
              <div><dt><b>1. Padankan unit</b></dt><dd>Adakah nombor casis pada laporan sama dengan kereta yang anda lihat? Semak tarikh dan bacaan odometer.</dd></div>
              <div><dt><b>2. Baca catatan pemeriksa</b></dt><dd>Minta terjemahan komen dan maksud simbol pada lakaran kereta. Panel mana yang ditandakan?</dd></div>
              <div><dt><b>3. Semak keadaan hari ini</b></dt><dd>Minta foto terkini panel tersebut. Semasa lawatan, bandingkan dengan laporan dan tanya tentang kerja pembaikan selepas lelongan.</dd></div>
            </dl>
            <div class="grade-dialog-actions">
              <a class="button-whatsapp" href="${window.IASBSite.whatsappUrl(`[Car Detail Page] Hai, boleh kongsikan laporan lelong ${title} dan terangkan gred ${car.grade} serta catatan pemeriksa? ${unitUrl}`)}" target="_blank" rel="noopener">Minta laporan di WhatsApp</a>
            </div>`;
          document.body.appendChild(dialog);
          dialog.querySelector("#gradeDialogClose").addEventListener("click", () => dialog.close());
          dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
        }
        dialog.showModal();
      });
    }

    /* Estimator + viewing + gallery interactions (contracts preserved) */
    document.getElementById("paymentEstimator")?.addEventListener("submit", event => event.preventDefault());
    const malaysiaDateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date()).reduce((parts, item) => {
      if (item.type !== "literal") parts[item.type] = item.value;
      return parts;
    }, {});
    const viewingDate = document.getElementById("viewingDate");
    if (viewingDate) viewingDate.min = `${malaysiaDateParts.year}-${malaysiaDateParts.month}-${malaysiaDateParts.day}`;

    const estimateFields = ["estimateDownpayment", "estimateYears"].map(id => document.getElementById(id)).filter(Boolean);
    if (estimateFields.length === 2) {
      const updateEstimate = () => {
        const downEl = document.getElementById("estimateDownpayment");
        const yearsEl = document.getElementById("estimateYears");
        const bad = downEl.validity.badInput || downEl.validity.rangeUnderflow || downEl.validity.rangeOverflow || !Number.isFinite(Number(downEl.value)) || Number(downEl.value) < 0;
        downEl.setAttribute("aria-invalid", String(bad));
        if (bad) {
          document.getElementById("estimateOutput").textContent = "Semak input";
          return;
        }
        document.getElementById("estimateOutput").textContent = money(paymentEstimate(car.price, downEl.value, yearsEl.value));
      };
      estimateFields.forEach(field => field.addEventListener("input", updateEstimate));
    }

    document.getElementById("viewingForm").addEventListener("submit", event => {
      event.preventDefault();
      const date = document.getElementById("viewingDate").value || "Flexible date";
      const time = document.getElementById("viewingTime").value;
      const message = `[Viewing Request] Hai Izuwan, saya nak book viewing untuk ${title} (${detailLine}). Preferred date/time: ${date}, ${time}. ${unitUrl}`;
      window.IASBLeadTracker?.track("viewing_request", { car_id: car.id, car_name: title, metadata: { date, time } });
      window.open(window.IASBSite.whatsappUrl(message), "_blank", "noopener");
    });

    let activePhoto = 0;
    const dialog = document.getElementById("carImageDialog");
    const reduceGalleryMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let galleryCloseTimer = 0;
    const animateGalleryImage = image => {
      if (reduceGalleryMotion || !image) return;
      image.classList.remove("is-changing");
      void image.offsetWidth;
      image.classList.add("is-changing");
    };
    const updateGallery = (index, updateMain = true) => {
      if (!photos.length) return;
      activePhoto = (index + photos.length) % photos.length;
      if (updateMain) {
        const mainImage = document.getElementById("carMainImage");
        if (mainImage) {
          mainImage.src = photos[activePhoto];
          mainImage.alt = `${title}, gambar ${activePhoto + 1} daripada ${photos.length}`;
          animateGalleryImage(mainImage);
        }
      }
      const largeImage = document.getElementById("carImageLarge");
      if (largeImage) {
        largeImage.src = photos[activePhoto];
        largeImage.alt = `${title}, gambar ${activePhoto + 1} daripada ${photos.length}`;
        animateGalleryImage(largeImage);
      }
      const dialogTitle = document.getElementById("carImageDialogTitle");
      if (dialogTitle) dialogTitle.textContent = title;
      const counter = document.getElementById("carImageCounter");
      if (counter) counter.textContent = `${activePhoto + 1} / ${photos.length}`;
      document.querySelectorAll("[data-car-thumb-index]").forEach(item => {
        const selected = Number(item.dataset.carThumbIndex) === activePhoto;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      const prev = document.getElementById("carImagePrev");
      const next = document.getElementById("carImageNext");
      if (prev) prev.hidden = photos.length < 2;
      if (next) next.hidden = photos.length < 2;
    };
    const openGallery = () => {
      if (!photos.length) return;
      updateGallery(activePhoto, false);
      dialog.showModal();
      window.clearTimeout(galleryCloseTimer);
      dialog.classList.remove("is-closing");
      dialog.classList.add("is-visible");
    };
    const closeGallery = () => {
      if (!dialog.open) return;
      window.clearTimeout(galleryCloseTimer);
      if (reduceGalleryMotion) {
        dialog.close();
        dialog.classList.remove("is-visible");
        return;
      }
      dialog.classList.remove("is-visible");
      dialog.classList.add("is-closing");
      galleryCloseTimer = window.setTimeout(() => {
        dialog.close();
        dialog.classList.remove("is-closing");
      }, 180);
    };

    // Native lazy loading can fetch the entire horizontal strip at once.
    // Keep one 76px thumbnail and its 8px gap ahead of each edge.
    const strip = root.querySelector(".car-thumbs");
    const loadThumbnail = button => {
      const image = button.querySelector("img[data-src]");
      if (!image) return;
      image.src = image.dataset.src;
      image.removeAttribute("data-src");
    };
    if (strip && typeof window.IntersectionObserver === "function") {
      thumbnailObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !entry.target.isConnected) continue;
          loadThumbnail(entry.target);
          observer.unobserve(entry.target);
        }
      }, { root: strip, rootMargin: "0px 84px" });
    }
    strip?.querySelectorAll("[data-car-thumb-index]").forEach(button => {
      if (thumbnailObserver) thumbnailObserver.observe(button);
      else loadThumbnail(button);
      button.addEventListener("focus", () => loadThumbnail(button), { once: true });
      button.addEventListener("click", () => {
        loadThumbnail(button);
        updateGallery(Number(button.dataset.carThumbIndex));
      });
    });
    const openCarImage = document.getElementById("openCarImage");
    if (openCarImage) openCarImage.onclick = openGallery;
    const closeBtn = document.getElementById("carImageClose");
    if (closeBtn) closeBtn.onclick = closeGallery;
    const prevBtn = document.getElementById("carImagePrev");
    if (prevBtn) prevBtn.onclick = () => updateGallery(activePhoto - 1);
    const nextBtn = document.getElementById("carImageNext");
    if (nextBtn) nextBtn.onclick = () => updateGallery(activePhoto + 1);
    dialog.onclick = event => { if (event.target === dialog) closeGallery(); };
    dialog.oncancel = event => { event.preventDefault(); closeGallery(); };
    dialog.onkeydown = event => {
      if (event.key === "ArrowLeft") updateGallery(activePhoto - 1);
      if (event.key === "ArrowRight") updateGallery(activePhoto + 1);
    };
    let touchStartX = 0;
    dialog.ontouchstart = event => { touchStartX = event.changedTouches[0].clientX; };
    dialog.ontouchend = event => {
      const distance = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(distance) > 45) updateGallery(activePhoto + (distance < 0 ? 1 : -1));
    };
  }

  // A failed download cannot establish that a vehicle has been withdrawn.
  let received = false;
  function showLoadError() {
    received = true;
    if (document.getElementById("vehicleSchema")) return;
    if (!requestedId) document.querySelector('meta[name="robots"]').content = "noindex, follow";
    const message = "Hai Izuwan, boleh bantu semak butiran kereta ini?" +
      (/^\d{1,10}$/.test(requestedId) ? " https://izuwanautomobile.com/car?id=" + requestedId : "");
    root.innerHTML = `<div class="inventory-state" role="status">
      <h1 style="font-size:clamp(1.5rem,4vw,2rem);margin-bottom:12px">Butiran kereta belum dapat dimuatkan</h1>
      <p>Cuba lagi atau hubungi kami melalui WhatsApp untuk menyemak status unit.</p>
      <button type="button" class="button button-primary" style="margin-top:16px" id="retryCarDetails">Cuba lagi</button>
      <a href="/inventory">Lihat inventori</a>
      <a href="${safeText(window.IASBSite.whatsappUrl(message))}" target="_blank" rel="noopener">WhatsApp Izuwan</a>
    </div>`;
    document.getElementById("retryCarDetails").onclick = () => location.reload();
  }

  function acceptInventory(data) {
    received = true;
    if (!Array.isArray(data?.inventory) || !data.inventory.length) return showLoadError();
    const found = findCar(data.inventory);
    const sheetMissing = window.IASBData?.sheetConfigured && data.inventorySource === "supabase";
    const missingIds = !window.IASBData?.configured && data.inventorySource === "google-sheet" && /^\d+$/.test(requestedId);
    if (!found.car && (sheetMissing || missingIds)) return showLoadError();
    render(found.car, found.allCars);
  }

  window.addEventListener("iasb:data", event => acceptInventory(event.detail));
  window.addEventListener("iasb:error", showLoadError);
  if (window.IASBData?.configured || window.IASBData?.sheetConfigured) {
    // The shared request may have finished before this script loaded.
    // Prefer the event when both notifications arrive to avoid a second render.
    window.IASBSite.loadManagedData().then(
      data => { if (!received) acceptInventory(data); },
      () => { if (!received) showLoadError(); }
    );
  } else {
    acceptInventory({ inventory: fallbackCars });
  }
})();
