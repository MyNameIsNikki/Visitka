(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Reveal on scroll — runs first so later failures cannot hide the page. */
  (function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!items.length) return;

    if (reducedMotion || !("IntersectionObserver" in window)) {
      items.forEach(el => el.classList.add("visible"));
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -36px" });

    items.forEach(el => observer.observe(el));
  })();

  /* Navigation */
  (function initNav() {
    const nav = document.getElementById("nav");
    const toggle = document.getElementById("mobileToggle");
    const links = document.getElementById("navLinks");
    if (!nav || !toggle || !links) return;

    const syncScroll = () => nav.classList.toggle("scrolled", window.scrollY > 20);
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });

    const setMenu = open => {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    };

    toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));

    links.querySelectorAll("a, .nav-cta").forEach(item => {
      item.addEventListener("click", () => setMenu(false));
    });

    document.addEventListener("click", event => {
      if (!links.classList.contains("open")) return;
      if (nav.contains(event.target)) return;
      setMenu(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && links.classList.contains("open")) {
        setMenu(false);
        toggle.focus();
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 780 && links.classList.contains("open")) setMenu(false);
    });
  })();

  /* Procedural wireframe orb — canvas 2D, pauses when hero is off-screen. */
  (function initOrb() {
    const canvas = document.getElementById("orbCanvas");
    const hero = document.querySelector(".hero");
    if (!canvas || !hero) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const finePointer = window.matchMedia("(pointer: fine)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let heroVisible = true;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    function shouldAnimate() {
      return !reducedMotion && finePointer && heroVisible && !document.hidden;
    }

    function drawOrb() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!width || !height) return;

      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.3;
      const radius = Math.min(width * 0.36, 200, height * 0.3);
      const time = reducedMotion ? 0.4 : performance.now() * 0.00016;
      const spin = time + currentX * 0.7;
      const tiltOffset = currentY * 0.35;
      const latitudes = 19;
      const longitudes = 46;
      const points = [];

      for (let i = 1; i < latitudes; i++) {
        const lat = -Math.PI / 2 + Math.PI * i / latitudes;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        for (let j = 0; j < longitudes; j++) {
          const lon = Math.PI * 2 * j / longitudes + spin;
          const x = cosLat * Math.cos(lon);
          const y = sinLat;
          const z = cosLat * Math.sin(lon);
          const tiltY = y * Math.cos(tiltOffset) - z * Math.sin(tiltOffset) * 0.4 + tiltOffset * 0.25;
          const depth = y * 0.25 + z * 0.9;
          const scale = 3.2 / (3.2 + depth * 0.55);
          points.push({
            x: cx + x * radius * scale,
            y: cy + tiltY * radius * scale,
            depth,
            row: i,
            col: j
          });
        }
      }

      const rows = latitudes - 1;
      ctx.lineWidth = 0.65;

      for (let k = 0; k < points.length; k++) {
        const p = points[k];
        const right = p.col + 1 < longitudes ? points[k + 1] : null;
        const down = p.row + 1 < rows ? points[k + longitudes] : null;

        for (const q of [right, down]) {
          if (!q) continue;
          const alpha = 0.045 + (p.depth + 1) * 0.05;
          ctx.strokeStyle = `rgba(183,255,83,${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }

        if (p.depth > -0.25 && p.col % 3 === 0) {
          ctx.fillStyle = p.col % 6 === 0 ? "rgba(183,255,83,.88)" : "rgba(185,154,255,.7)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.depth > 0.6 ? 1.8 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (shouldAnimate()) frame = requestAnimationFrame(drawOrb);
    }

    function resizeOrb() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawOrb();
    }

    if ("ResizeObserver" in window) new ResizeObserver(resizeOrb).observe(canvas);
    else window.addEventListener("resize", resizeOrb);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        heroVisible = entries[0].isIntersecting;
        if (heroVisible) drawOrb();
        else cancelAnimationFrame(frame);
      }, { threshold: 0.01 }).observe(hero);
    }

    if (finePointer && !reducedMotion) {
      hero.addEventListener("pointermove", event => {
        const rect = hero.getBoundingClientRect();
        targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        if (!frame) drawOrb();
      }, { passive: true });
      hero.addEventListener("pointerleave", () => { targetX = 0; targetY = 0; }, { passive: true });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(frame);
      else drawOrb();
    });

    resizeOrb();
  })();

  /* Contact modal */
  (function initModal() {
    const modal = document.getElementById("contactModal");
    const form = document.getElementById("contactForm");
    if (!modal) return;

    const main = document.getElementById("main");
    const footer = document.querySelector(".footer");
    const status = document.getElementById("formStatus");
    let opener = null;

    const focusable = () => [...modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(el => el.getClientRects().length);

    function setBackgroundInert(value) {
      [main, footer].forEach(el => {
        if (el) el.inert = value;
      });
    }

    function openModal() {
      opener = document.activeElement;
      const links = document.getElementById("navLinks");
      if (links) links.classList.remove("open");
      const toggle = document.getElementById("mobileToggle");
      if (toggle) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Открыть меню");
      }
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
      document.body.classList.add("modal-open");
      setBackgroundInert(true);
      window.setTimeout(() => {
        const first = modal.querySelector("#contactName") || modal.querySelector(".modal-close");
        if (first) first.focus();
      }, 80);
    }

    function closeModal() {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("modal-open");
      setBackgroundInert(false);
      if (opener && typeof opener.focus === "function") opener.focus();
    }

    document.querySelectorAll(".open-contact").forEach(button => {
      button.addEventListener("click", openModal);
    });

    modal.querySelectorAll("[data-close-modal]").forEach(el => {
      el.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", event => {
      if (!modal.classList.contains("open")) return;

      if (event.key === "Escape") {
        closeModal();
        return;
      }

      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    if (!form) return;

    const setStatus = (text, isError = false) => {
      if (!status) return;
      status.textContent = text;
      status.classList.toggle("is-error", isError);
    };

    function buildLetter() {
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const company = String(data.get("company") || "").trim() || "не указана";
      const type = String(data.get("type") || "Рабочее предложение");
      const direction = String(data.get("direction") || "Full-Stack");
      const contact = String(data.get("contact") || "").trim();
      const message = String(data.get("message") || "").trim();

      const subject = `${type} (${direction}): предложение для Nikki Aleynikov`;
      const body = [
        "Здравствуйте, Nikki!",
        "",
        `Меня зовут ${name}.`,
        `Компания: ${company}`,
        `Формат: ${type}`,
        `Направление: ${direction}`,
        `Контакт для ответа: ${contact}`,
        "",
        "О позиции или задаче:",
        message,
        "",
        "Письмо отправлено с сайта-портфолио."
      ].join("\n");

      return { subject, body };
    }

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch { ok = false; }
        area.remove();
        return ok;
      }
    }

    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!form.reportValidity()) {
        setStatus("Заполните обязательные поля: имя, контакт и описание задачи.", true);
        return;
      }

      const { subject, body } = buildLetter();
      const mailto = `mailto:aleynikovnv@mail.ru?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      setStatus("Открываю почтовое приложение. Если ничего не произошло, скопируйте письмо кнопкой рядом.");
      window.location.href = mailto;
    });

    const copyButton = document.getElementById("copyLetter");
    if (copyButton) {
      copyButton.addEventListener("click", async () => {
        if (!form.reportValidity()) {
          setStatus("Заполните обязательные поля: имя, контакт и описание задачи.", true);
          return;
        }
        const { subject, body } = buildLetter();
        const copied = await copyText(`Кому: aleynikovnv@mail.ru\nТема: ${subject}\n\n${body}`);
        setStatus(copied
          ? "Письмо скопировано — вставьте его в почту или Telegram."
          : "Не удалось скопировать автоматически. Выделите текст письма вручную.", !copied);
      });
    }
  })();

  /* Resume actions */
  (function initResume() {
    const copyButton = document.getElementById("copyResumeLink");
    const label = copyButton ? copyButton.querySelector(".button-label") : null;

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch { ok = false; }
        area.remove();
        return ok;
      }
    }

    if (copyButton) {
      copyButton.addEventListener("click", async () => {
        const url = `${window.location.href.split("#")[0]}#resume`;
        const original = label ? label.textContent : copyButton.textContent;
        const copied = await copyText(url);
        if (copied) {
          if (label) label.textContent = "Ссылка скопирована";
          else copyButton.textContent = "Ссылка скопирована";
          window.setTimeout(() => {
            if (label) label.textContent = original;
            else copyButton.textContent = original;
          }, 1800);
        } else {
          window.location.hash = "resume";
        }
      });
    }

    const printButton = document.getElementById("printResume");
    if (printButton) printButton.addEventListener("click", () => window.print());
  })();
})();
