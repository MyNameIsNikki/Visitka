/* MAX has no phone-number deep link, so on desktop a click copies the number;
   on touch devices the tel: link opens the dialer as usual. */
(function initPhoneCopy() {
  const PHONE = "+79283550777";
  const LABEL = "+7 928 355-07-77";
  const links = Array.from(document.querySelectorAll("[data-copy-phone]"));
  if (!links.length) return;

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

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

  function notify(text) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.textContent = text;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    window.setTimeout(() => {
      toast.classList.remove("show");
      window.setTimeout(() => toast.remove(), 300);
    }, 2600);
  }

  links.forEach((link) => {
    link.setAttribute("title", `Скопировать номер для MAX: ${LABEL}`);
    link.addEventListener("click", async (event) => {
      if (!finePointer.matches) return;
      event.preventDefault();
      const ok = await copyText(PHONE);
      notify(ok
        ? `Номер для MAX скопирован: ${LABEL}`
        : `Не удалось скопировать. Номер для MAX: ${LABEL}`);
    });
  });
})();
