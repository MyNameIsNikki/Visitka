(() => {
  const cursor = document.getElementById("custom-cursor");
  if (!cursor || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const dot = cursor.querySelector("span");
  let frame = 0;
  let x = -100;
  let y = -100;

  document.documentElement.classList.add("custom-cursor");
  cursor.hidden = false;

  document.addEventListener("pointermove", event => {
    x = event.clientX;
    y = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      frame = 0;
    });
  }, { passive: true });

  document.addEventListener("pointerover", event => {
    const target = event.target.closest?.("a, button, [role=button], input[type=submit], input[type=button], label");
    cursor.classList.toggle("is-hovering", Boolean(target));
    const textField = event.target.closest?.("input:not([type=button]):not([type=submit]), textarea, select, [contenteditable=true]");
    cursor.classList.toggle("is-text", Boolean(textField));
  }, { passive: true });

  document.addEventListener("pointerdown", () => cursor.classList.add("is-down"), { passive: true });
  document.addEventListener("pointerup", () => cursor.classList.remove("is-down"), { passive: true });
  document.addEventListener("pointercancel", () => cursor.classList.remove("is-down"), { passive: true });
  document.addEventListener("pointerleave", () => cursor.classList.add("is-hidden"));
  document.addEventListener("pointerenter", () => cursor.classList.remove("is-hidden"));
})();
