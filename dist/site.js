/* ============================================================
   IZUWAN — global shell + shared business logic (site.js v2)
   One nav IA for all pages, one finance formula, one status map.
   Spec: FINAL-REDESIGN-SPEC.md §1.6, §2, §5.
   ============================================================ */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const cleanPath = value => String(value || "").replace(/(^|\/)index\.html(?=([?#]|$))/i, "$1").replace(/\.html(?=([?#]|$))/gi, "");
  const pageFile = () => {
    const name = location.pathname.split("/").filter(Boolean).pop() || "index";
    return name.endsWith(".html") ? name : `${name}.html`;
  };

  function safeText(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  /* Stock status language — single map (spec §5) */
  const stockStatusLabels = {
    AVAILABLE: "Ready Stock",
    INCOMING: "Akan Tiba",
    "PORT KLANG": "Di Pelabuhan",
    "DONE PAID DUTI": "Sedia Diproses",
    RESERVED: "Ditempah",
    BOOKED: "Ditempah",
    SOLD: "Terjual"
  };

  /* Accessibility: skip link for every page */
  const mainContent = document.querySelector("main");
  if (mainContent) {
    mainContent.id ||= "main-content";
    if (!document.querySelector(".skip-link")) {
      const skipLink = document.createElement("a");
      skipLink.className = "skip-link";
      skipLink.href = `#${mainContent.id}`;
      skipLink.textContent = "Langkau ke kandungan utama";
      document.body.prepend(skipLink);
    }
  }

  function eventIsLive(event) {
    if (!event?.is_active) return false;
    const now = new Date();
    const start = event.start_date ? new Date(`${event.start_date}T00:00:00`) : null;
    const end = event.end_date ? new Date(`${event.end_date}T23:59:59`) : null;
    return (!start || start <= now) && (!end || end >= now);
  }

  function formatEventDate(value) {
    if (!value) return "";
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-MY", { day: "2-digit", month: "short" });
  }

  /* ------------------------------------------------------------
     Navigation — ONE IA everywhere (spec §2)
     ------------------------------------------------------------ */
  const NAV_LINKS = [
    { label: "Inventory", href: "/inventory", match: ["inventory.html", "car.html"] },
    { label: "Izuwan Select", href: "/select-programme", match: ["select-programme.html"] },
    { label: "Find My Car", href: "/find-car", match: ["find-car.html"] },
    { label: "Tools", href: "/calculator", match: ["calculator.html", "otr.html", "model-guides.html"], children: [
      { label: "Loan Calculator", href: "/calculator", match: "calculator.html" },
      { label: "OTR Calculator", href: "/otr", match: "otr.html" },
      { label: "Model Guides", href: "/model-guides", match: "model-guides.html" }
    ] },
    { label: "Dunia Auto", href: "/news", match: ["news.html"] },
    { label: "Showroom", href: "/contact", match: ["contact.html"] }
  ];

  function applyNav() {
    document.querySelectorAll('.site-header .brand, footer .brand').forEach(brand => {
      const darkFooter = Boolean(brand.closest('footer'));
      const logo = darkFooter ? 'company-logo.png' : 'company-logo-light.png';
      brand.innerHTML = `<img class="official-brand-logo" src="/assets/${logo}" alt="Izuwan Automobile — Imported Car Dealer" width="${darkFooter ? 2911 : 2067}" height="${darkFooter ? 1070 : 761}">`;
    });
    const mainNav = $("siteNav") || $("mainNav");
    if (mainNav) {
      mainNav.setAttribute("aria-label", "Navigasi utama");
      mainNav.innerHTML = NAV_LINKS.map(link => link.children
        ? `<details class="nav-tools"><summary>${link.label}</summary><div>${link.children.map(child => `<a href="${child.href}" data-match="${child.match}">${child.label}</a>`).join("")}</div></details>`
        : `<a href="${link.href}" data-match="${link.match.join(",")}">${link.label}</a>`
      ).join("");
      const current = pageFile();
      mainNav.querySelectorAll("a").forEach(link => {
        const isCurrent = String(link.dataset.match || "").split(",").includes(current);
        link.classList.toggle("active", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
        link.addEventListener("click", () => {
          mainNav.classList.remove("open");
          const button = $("menuButton");
          if (button) button.setAttribute("aria-expanded", "false");
        });
      });
      const tools = mainNav.querySelector(".nav-tools");
      if (tools) tools.classList.toggle("active", ["calculator.html", "otr.html", "model-guides.html"].includes(current));
    }
    const footer = document.querySelector("footer");
    const footerNav = footer?.querySelector("nav");
    if (footerNav) {
      footerNav.setAttribute("aria-label", "Navigasi footer");
      footerNav.innerHTML = `
        <a href="/inventory">Inventory</a>
        <a href="/select-programme">Izuwan Select</a>
        <a href="/news">Dunia Auto</a>
        <a href="/about">About</a>
        <a href="/contact">Showroom</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>`;
    }
    if (footer && !footer.querySelector(".site-footer-contact")) {
      const footerContact = document.createElement("div");
      footerContact.className = "site-footer-contact";
      footerContact.innerHTML = `<div><strong>HQ Taman Wahyu</strong><address>Lot 65419, Jalan Kuching, Mukim Batu, 51200 Kuala Lumpur</address><span>Setiap hari, 9:00 pagi hingga 7:00 malam</span></div><div class="site-footer-actions"><a href="tel:+60192788667">Telefon</a><a data-footer-whatsapp target="_blank" rel="noopener">WhatsApp</a><a href="https://waze.com/ul?q=Lot%2065419%2C%20Jalan%20Kuching%2C%20Mukim%20Batu%2C%2051200%20Kuala%20Lumpur&navigate=yes" target="_blank" rel="noopener">Waze</a></div><small>SSM 201501006923 (1132255-W)</small>`;
      footer.prepend(footerContact);
    }
    const menuButton = $("menuButton") || document.querySelector(".site-header .menu-button");
    if (menuButton && mainNav) {
      menuButton.setAttribute("aria-controls", mainNav.id);
      menuButton.setAttribute("aria-expanded", menuButton.getAttribute("aria-expanded") || "false");
      menuButton.addEventListener("click", () => {
        const open = mainNav.classList.toggle("open");
        menuButton.setAttribute("aria-expanded", String(open));
        menuButton.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
      });
      document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !mainNav.classList.contains("open")) return;
        mainNav.classList.remove("open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Buka menu");
        menuButton.focus();
      });
    }
  }
  applyNav();

  /* Internal .html links → clean URLs */
  function cleanInternalLinks(root = document) {
    const links = [...(root.matches?.('a[href]') ? [root] : []), ...(root.querySelectorAll?.('a[href]') || [])];
    links.forEach(link => {
      const href = link.getAttribute('href');
      if (!href || /^(?:[a-z]+:|#|\/\/)/i.test(href)) return;
      const clean = cleanPath(href) || "/";
      if (clean !== href) link.setAttribute('href', clean);
    });
  }
  cleanInternalLinks();
  new MutationObserver(entries => entries.forEach(entry => entry.addedNodes.forEach(node => {
    if (node.nodeType === 1) cleanInternalLinks(node);
  }))).observe(document.body, { childList: true, subtree: true });

  /* Scrolled header state + reveal system */
  function bindScrollUi() {
    const topbar = document.querySelector(".page-topbar, .site-header");
    const update = () => topbar?.classList.toggle("scrolled", window.scrollY > 18);
    window.addEventListener("scroll", update, { passive: true });
    update();
  }
  bindScrollUi();

  // Public photos may be removed upstream. Keep the link/gallery usable and
  // announce the missing image without substituting another vehicle's photo.
  document.addEventListener("error", event => {
    const image = event.target;
    if (image.tagName !== "IMG" || !image.closest(".vehicle-media, .car-main-image-button, .car-image-viewer, .handover-card")) return;
    image.hidden = true;
    const parent = image.parentElement;
    if (parent.querySelector(".media-failure")) return;
    const message = document.createElement("span");
    message.className = "media-failure";
    message.setAttribute("role", "status");
    message.textContent = "Foto tidak dapat dimuatkan. Minta foto unit daripada advisor.";
    parent.appendChild(message);
  }, true);
  document.addEventListener("load", event => {
    const image = event.target;
    if (image.tagName !== "IMG") return;
    const message = image.parentElement?.querySelector(".media-failure");
    if (message) { message.remove(); image.hidden = false; }
  }, true);

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let motionPaused = false;
  try { motionPaused = sessionStorage.getItem("iasb-motion-paused") === "true"; } catch {}

  function bindReveals() {
    const selectChapter = document.querySelector(".select-editorial");
    if (selectChapter && "IntersectionObserver" in window) {
      const routeObserver = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) { selectChapter.classList.add("in-view"); routeObserver.disconnect(); }
      }, { threshold: .15 });
      routeObserver.observe(selectChapter);
    }
    const revealTargets = document.querySelectorAll(
      ".page-hero, .inventory-heading, .inventory-card, .section-heading, .finder-step, " +
      ".calculator-shell, .otr-shell, .profile-grid, .values-grid article, .journey-section li, " +
      ".process-grid article, .programme-feature, .contact-layout > *, .team-grid article, " +
      ".brand-proof article, .hq-strip, .home-cta, .car-confidence-strip article"
    );
    revealTargets.forEach((node, index) => {
      if (node.classList.contains("reveal")) return;
      node.classList.add("reveal");
      node.style.setProperty("--reveal-delay", `${Math.min(index % 4, 3) * 60}ms`);
    });
    const motionOff = prefersReducedMotion.matches || motionPaused || window.matchMedia("(max-width: 600px)").matches;
    if (!("IntersectionObserver" in window) || motionOff) {
      revealTargets.forEach(node => node.classList.add("revealed"));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("revealed");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -40px" });
    revealTargets.forEach(node => observer.observe(node));
  }
  bindReveals();

  /* Floating WhatsApp + back to top (inner pages). Pages that ship their own
     floating WhatsApp element (homepage #floatingWhatsapp) own that UI instead. */
  (function bindQuickActions() {
    const existing = document.querySelector(".quick-actions");
    const pageOwnsFloating = document.querySelector(".floating-whatsapp, .mobile-cta");
    if (existing || pageOwnsFloating) return;
    const quickActions = document.createElement("div");
    quickActions.className = "quick-actions";
    quickActions.innerHTML = `
      <a class="floating-whatsapp" data-floating-whatsapp target="_blank" rel="noopener" aria-label="WhatsApp Izuwan Automobile">
        <span class="advisor-avatar" aria-hidden="true">IA<i></i></span>
        <span><small>SOALAN TENTANG KERETA?</small><b>Sembang dengan Advisor</b></span>
      </a>
      <button class="back-to-top" type="button" aria-label="Kembali ke atas">↑</button>`;
    document.body.appendChild(quickActions);
    const backToTop = quickActions.querySelector(".back-to-top");
    backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? "auto" : "smooth" }));
    const updateVisibility = () => backToTop.classList.toggle("visible", window.scrollY > 650);
    window.addEventListener("scroll", updateVisibility, { passive: true });
    updateVisibility();
  })();

  /* Mobile action bar — Home / Stock / WhatsApp / Find / Tools */
  (function buildMobileBar() {
    if (document.querySelector(".mobile-action-bar, .mobile-cta, .car-detail-main")) return;
    const mobileActions = document.createElement("nav");
    mobileActions.className = "mobile-action-bar";
    mobileActions.setAttribute("aria-label", "Navigasi utama mudah alih");
    const currentPage = pageFile();
    const mobileMessage = currentPage === "contact.html"
      ? "Hai, saya ingin buat temu janji untuk melawat HQ Izuwan Automobile di Taman Wahyu."
      : currentPage === "select-programme.html"
        ? "Hai, saya berminat dengan Izuwan Select Programme dan ingin source kereta dari Jepun."
        : currentPage === "car.html"
          ? "Hai, saya ingin bertanya tentang kereta di Izuwan Automobile."
          : "Hai, saya ingin bertanya tentang kereta di Izuwan Automobile.";
    const activeMobileItem = currentPage === "index.html"
      ? "home"
      : ["inventory.html", "car.html"].includes(currentPage)
        ? "stock"
        : ["find-car.html", "select-programme.html"].includes(currentPage)
          ? "find"
          : ["calculator.html", "otr.html", "model-guides.html"].includes(currentPage)
            ? "tools"
            : "";
    const mobileIcons = {
      home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="nav-fill" d="M3.5 10.6 12 3.8l8.5 6.8v9a1.4 1.4 0 0 1-1.4 1.4h-4.6v-6.2h-5V21H4.9a1.4 1.4 0 0 1-1.4-1.4z"/></svg>`,
      stock: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 16.8h13.6l-1.2-5.1a2.5 2.5 0 0 0-2.4-1.9H8.8a2.5 2.5 0 0 0-2.4 1.9z"/><path d="M3.5 16.8h17v2.3a1.4 1.4 0 0 1-1.4 1.4H4.9a1.4 1.4 0 0 1-1.4-1.4zM6.3 9.8 8 6.5h8l1.7 3.3"/><circle cx="7" cy="17.5" r="1.1"/><circle cx="17" cy="17.5" r="1.1"/></svg>`,
      whatsapp: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L4 20l1.1-4a8.2 8.2 0 1 1 15.1-4.3Z"/><path d="M9.1 8.2c.2-.5.4-.5.8-.5h.4c.1 0 .3 0 .4.4l.8 1.9c.1.3.1.5-.1.7l-.6.7c-.2.2-.2.4 0 .7.7 1.2 1.7 2.1 2.9 2.7.3.2.5.1.7-.1l.8-1c.2-.2.4-.3.7-.2l1.8.9c.3.1.5.2.5.4 0 .2-.1 1.2-.6 1.7-.5.6-1.4.9-2.2.9-.6 0-1.4-.2-2.5-.7-1.4-.6-2.5-1.4-3.5-2.4-1-1-1.8-2.2-2.3-3.4-.5-1.1-.5-2-.4-2.6.1-.5.3-1 .6-1.4Z"/></svg>`,
      find: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.3 15.3 5.2 5.2M10.5 7.7v5.6M7.7 10.5h5.6"/></svg>`,
      tools: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="2.2"/><path d="M7.5 7.2h9M8 11h1M12 11h1M16 11h1M8 14.5h1M12 14.5h1M16 14.5h1M8 18h1M12 18h1M16 18h1"/></svg>`
    };
    const mobileItems = [
      { key: "home", href: "/", label: "Home" },
      { key: "stock", href: "/inventory", label: "Stock" },
      { key: "whatsapp", label: "WhatsApp", primary: true },
      { key: "find", href: "/find-car", label: "Find Car" },
      { key: "tools", href: "/calculator", label: "Tools" }
    ];
    mobileActions.innerHTML = mobileItems.map(item => {
      const isActive = item.key === activeMobileItem;
      const attributes = item.primary
        ? `data-mobile-whatsapp data-whatsapp-message="${safeText(mobileMessage)}" target="_blank" rel="noopener" aria-label="WhatsApp Izuwan Automobile"`
        : `href="${item.href}"${isActive ? ' aria-current="page"' : ""}`;
      return `<a class="mobile-nav-item${item.primary ? " mobile-nav-primary" : ""}${isActive ? " active" : ""}" ${attributes}>
        <span class="mobile-nav-icon">${mobileIcons[item.key]}</span>
        <b>${item.label}</b>
      </a>`;
    }).join("");
    document.body.appendChild(mobileActions);
  })();

  /* ------------------------------------------------------------
     Shared business API
     ------------------------------------------------------------ */
  window.IASBSite = {
    STATUS_LABELS: stockStatusLabels,
    settings: null,
    salesmen: [],
    statusLabel(value) {
      return stockStatusLabels[String(value || "AVAILABLE").toUpperCase()] || String(value || "Ready Stock");
    },
    financeAssumptions() {
      return {
        depositPct: 10,
        years: 9,
        rate: Number(this.settings?.default_interest) || 3.2
      };
    },
    monthlyEstimate(price, options = {}) {
      const assumptions = { ...this.financeAssumptions(), ...options };
      const vehiclePrice = Math.max(0, Number(price) || 0);
      const deposit = options.downpayment === undefined
        ? vehiclePrice * (Number(assumptions.depositPct) || 0) / 100
        : Math.max(0, Number(options.downpayment) || 0);
      const principal = Math.max(0, vehiclePrice - deposit);
      const years = Math.max(1, Number(assumptions.years) || 9);
      const rate = Math.max(0, Number(assumptions.rate) || 0);
      return Math.round((principal + principal * (rate / 100) * years) / (years * 12));
    },
    whatsappUrl(message, preferredNumber = "") {
      const number = preferredNumber || this.settings?.whatsapp_number || window.IASB_CONFIG?.fallbackWhatsapp || "";
      const base = number ? `https://wa.me/${number.replace(/\D/g, "")}` : "https://wa.me/";
      return `${base}?text=${encodeURIComponent(message)}`;
    },
    applyManagedData(settings, salesmen, events = []) {
      this.settings = settings || null;
      this.salesmen = salesmen || [];
      const company = settings?.company_name || "Izuwan Automobile";
      const shortName = company.split(" ")[0].toUpperCase();

      document.querySelectorAll("[data-company-name]").forEach(node => { node.textContent = company; });
      document.querySelectorAll("[data-brand-name]").forEach(node => { node.textContent = shortName; });
      document.querySelectorAll("[data-pricelist-date]").forEach(node => {
        node.textContent = settings?.pricelist_date || "Terkini";
      });
      document.querySelectorAll("[data-main-whatsapp]").forEach(link => {
        const programmePage = location.pathname.includes("select-programme");
        const contactPage = location.pathname.includes("/contact");
        const customMessage = link.dataset.whatsappMessage;
        const message = customMessage || (programmePage
          ? "Hai, saya berminat dengan Izuwan Select Programme dan ingin source kereta dari Jepun."
          : contactPage
            ? "Hai, saya ingin buat temu janji untuk melawat HQ Izuwan Automobile di Taman Wahyu."
            : "Hai, saya ingin bertanya tentang kereta di Izuwan Automobile.");
        link.href = this.whatsappUrl(message);
      });
      document.querySelectorAll("[data-floating-whatsapp]").forEach(link => {
        link.href = this.whatsappUrl("Hai, saya ingin bertanya tentang kereta di Izuwan Automobile.");
      });
      document.querySelectorAll("[data-mobile-whatsapp]").forEach(link => {
        link.href = this.whatsappUrl(link.dataset.whatsappMessage || "Hai, saya ingin bertanya tentang kereta di Izuwan Automobile.");
      });
      document.querySelectorAll("[data-footer-whatsapp]").forEach(link => {
        link.href = this.whatsappUrl("Hai, saya ingin bercakap dengan advisor Izuwan Automobile.");
      });

      const liveEvent = (events || []).find(eventIsLive);
      if (settings?.promotion_banner && !liveEvent) {
        document.querySelectorAll("[data-promotion-banner]").forEach(node => {
          node.textContent = settings.promotion_banner;
          node.classList.remove("hidden");
        });
      } else {
        document.querySelectorAll("[data-promotion-banner]").forEach(node => node.classList.add("hidden"));
      }

      const isHome = pageFile() === "index.html";
      document.querySelector(".site-event-banner")?.remove();
      const showEventBanner = Boolean(liveEvent && isHome);
      if (showEventBanner) {
        const banner = document.createElement("section");
        banner.className = "site-event-banner";
        const dateText = [formatEventDate(liveEvent.start_date), formatEventDate(liveEvent.end_date)].filter(Boolean).join(" – ");
        const message = liveEvent.cta_message || `Hai, saya nak tahu info lanjut tentang ${liveEvent.title}.`;
        const managedCta = liveEvent.cta_label || "WhatsApp";
        const ctaText = managedCta.length > 20 ? "WhatsApp tawaran" : managedCta;
        banner.innerHTML = `
          <div class="site-event-media">${liveEvent.banner_url ? `<img src="${safeText(liveEvent.banner_url)}" alt="${safeText(liveEvent.title)}">` : `<span>IA</span>`}</div>
          <div class="site-event-copy">
            <small>${safeText(liveEvent.kicker || "SPECIAL EVENT")}</small>
            <h2>${safeText(liveEvent.title)}</h2>
            <span>${safeText([dateText, liveEvent.location].filter(Boolean).join(" · "))}</span>
          </div>
          <div class="site-event-actions">
            <a class="event-details-link" href="/events">Info lanjut</a>
            <a class="event-whatsapp-link" href="${this.whatsappUrl(message)}" target="_blank" rel="noopener">${safeText(ctaText)} ↗</a>
          </div>`;
        document.querySelector(".page-topbar, .site-header")?.insertAdjacentElement("afterend", banner);
      }

      if (settings?.logo_url) {
        document.querySelectorAll("[data-brand-logo]").forEach(image => {
          image.src = settings.logo_url;
          image.classList.remove("hidden");
        });
        document.querySelectorAll("[data-brand-mark]").forEach(mark => mark.classList.add("hidden"));
      }
    }
  };

  window.IASBSite.applyManagedData(null, [], []);

  // Keep the static guide links aligned with the curated, photographed stock.
  // The general model searches remain available if a specific unit leaves the feed.
  const photoLinks = document.querySelectorAll("a[data-photo-unit]");
  if (photoLinks.length) {
    const updatePhotoLinks = data => {
      const complete = !window.IASBData?.sheetConfigured || data?.inventorySource === "google-sheet";
      const rows = complete && Array.isArray(data?.inventory) ? data.inventory : [];
      photoLinks.forEach(link => {
        const id = new URL(link.href).searchParams.get("id");
        const matches = rows.filter(car => car && String(car.id) === id);
        const car = matches[0];
        const eligible = matches.length === 1 && car.is_active !== false &&
          ["AVAILABLE", "READY STOCK"].includes(String(car.status).trim().toUpperCase()) &&
          [car.brand, car.model, car.year].join(" ") === link.dataset.photoUnit &&
          [car.image_url, ...(Array.isArray(car.gallery_urls) ? car.gallery_urls : [])]
            .some(src => typeof src === "string" && src.trim());
        if (!eligible) link.remove();
      });
    };
    window.addEventListener("iasb:data", event => updatePhotoLinks(event.detail));
    window.addEventListener("iasb:error", () => updatePhotoLinks(null));
    if (!window.IASBData?.configured && !window.IASBData?.sheetConfigured) updatePhotoLinks(null);
  }

  /* Share a single request with homepage consumers; late subscribers can use
     the same promise instead of missing iasb:data or fetching everything twice. */
  let managedDataRequest = null;
  let managedDataPending = false;
  window.IASBSite.loadManagedData = function ({ force = false } = {}) {
    if (managedDataRequest && (!force || managedDataPending)) return managedDataRequest;
    managedDataPending = true;
    managedDataRequest = (async () => {
      let timeout;
      try {
        if (!window.IASBData?.configured && !window.IASBData?.sheetConfigured) throw new Error("Inventory source unavailable");
        const managed = await Promise.race([
          window.IASBData.loadPublicData(),
          new Promise((_, reject) => {
            timeout = window.setTimeout(() => reject(new Error("Inventory request timed out")), 15000);
          })
        ]);
        window.IASBSite.applyManagedData(managed.settings, managed.salesmen, managed.events);
        window.dispatchEvent(new CustomEvent("iasb:data", { detail: managed }));
        return managed;
      } catch (error) {
        console.warn("Managed site data unavailable.", error);
        window.dispatchEvent(new CustomEvent("iasb:error", { detail: { error } }));
        throw error;
      } finally {
        window.clearTimeout(timeout);
        managedDataPending = false;
      }
    })();
    return managedDataRequest;
  };
  if (window.IASBData?.configured || window.IASBData?.sheetConfigured) {
    // Event subscribers handle failures; prevent an unhandled rejection when
    // a page has no promise-based consumer.
    window.IASBSite.loadManagedData().catch(() => {});
  }
})();

// Optional first-party event names only. Never forward an enquiry URL or form value.
(function () {
  "use strict";
  if (location.hostname !== "izuwanautomobile.com" && location.hostname !== "www.izuwanautomobile.com") return;
  if (window.IASB_PREVIEW || navigator.globalPrivacyControl || !document.querySelector("footer")) return;
  const page = location.pathname.replace(/\.html$/, "").replace(/^\/index$/, "/");
  if (!/^\/(about|calculator|car|contact|events|find-car|inventory|model-guides|news|otr|privacy|select-programme|terms)?$/.test(page)) return;
  const id = "G-8QDLRMFJVF";
  const key = "iasb-analytics-choice-v1";
  let choice;
  try { choice = localStorage.getItem(key); } catch { return; }
  let active = false;
  function start() {
    if (active) return;
    // The tag can reconstruct query strings. Allow only known public routes.
    function safeRoute(u) {
      if (!u.search) return true;
      return (/^\/car(?:\.html)?$/.test(u.pathname) && /^\?id=\d{1,10}$/.test(u.search))
        || (/^\/inventory(?:\.html)?$/.test(u.pathname) && /^\?search=(Alphard|Vellfire|Harrier|Prado|GR86|Civic(?:%20|\+)(?:FL1|Type(?:%20|\+)R))$/.test(u.search));
    }
    if (!safeRoute(location) || (document.referrer && !safeRoute(new URL(document.referrer)))) return;
    active = true;
    const url = new URL(page, location.origin);
    const carId = new URLSearchParams(location.search).get("id");
    if (page === "/car" && /^\d{1,10}$/.test(carId)) url.searchParams.set("id", carId);
    let referrer = "";
    try { referrer = new URL(document.referrer).origin + "/"; } catch {}
    window.dataLayer = window.dataLayer || [];
    function tag() { window.dataLayer.push(arguments); }
    tag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    tag("js", new Date());
    const fields = { page_location: url.href, page_referrer: referrer, page_title: document.title };
    tag("set", fields);
    tag("config", id, {
      send_page_view: false,
      ...fields,
      allow_google_signals: false, allow_ad_personalization_signals: false
    });
    tag("event", "page_view", { ...fields, send_to: id });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    script.referrerPolicy = "origin";
    document.head.appendChild(script);
    document.addEventListener("click", event => {
      const link = event.target.closest?.("a[href]");
      if (!link) return;
      const host = link.hostname;
      let action;
      if (link.protocol === "tel:") action = "phone_click";
      else if (/^(wa\.me|(?:api\.|web\.)?whatsapp\.com)$/.test(host)) action = "whatsapp_click";
      else if (/^(www\.)?waze\.com$/.test(host) || host === "maps.app.goo.gl" ||
        (host === "www.google.com" && link.pathname.startsWith("/maps"))) action = "directions_click";
      if (action && safeRoute(location)) tag("event", action, { ...fields, send_to: id });
    }, true);
  }
  if (choice === "yes") start();
  if (choice && page !== "/privacy") return;
  // Keep both choices in normal flow below the hero, clear of the mobile navigation.
  const hero = page === "/" && document.querySelector(".drive-hero");
  const note = document.createElement("aside");
  note.setAttribute("aria-label", "Pilihan analitik");
  note.style.cssText = hero
    ? "padding:12px var(--gutter);background:#202024;color:white;display:flex;justify-content:center;align-items:center;gap:8px 20px;flex-wrap:wrap;font:14px/1.45 var(--body,system-ui)"
    : "background:#12171e;color:white;font:14px/1.5 system-ui;padding:16px 5%;text-align:center";
  note.innerHTML = '<span>Benarkan kuki Google Analytics untuk mengukur lawatan dan klik seperti WhatsApp? <a style="color:inherit;text-decoration:underline" href="/privacy">Privasi</a></span> ';
  const actions = hero ? document.createElement("div") : note;
  if (hero) {
    actions.style.cssText = "display:flex;gap:8px";
    note.appendChild(actions);
  }
  for (const [value, label] of [["yes", "Benarkan"], ["no", "Tolak"]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.style.cssText = hero
      ? "min-height:44px;min-width:94px;padding:0 12px;border:1px solid #ffffff80;border-radius:5px;font:inherit;color:inherit;background:transparent;cursor:pointer"
      : "margin:4px;padding:10px 14px;border:1px solid white;border-radius:8px;color:white;background:transparent;cursor:pointer";
    button.setAttribute("aria-pressed", String(choice === value));
    button.onclick = () => {
      try { localStorage.setItem(key, value); } catch { note.remove(); return; }
      note.remove();
      if (value === "yes") start();
      else if (active) { window["ga-disable-" + id] = true; location.reload(); }
    };
    actions.appendChild(button);
  }
  if (hero) hero.after(note);
  else document.querySelector("footer").before(note);
})();
