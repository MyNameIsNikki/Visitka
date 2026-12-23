(() => {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Reveal on scroll – runs first so later failures cannot hide the page. */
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

  /* WebGL hero orb – wireframe sphere, orbit rings, pointer + scroll reactive. Falls back to the 2D canvas below. */
  (function initHeroGL() {
    const canvas = document.getElementById("orbCanvas");
    const hero = document.querySelector(".hero");
    if (!canvas || !hero) return;

    let gl = null;
    try {
      const opts = { alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true };
      gl = canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
    } catch {
      gl = null;
    }
    if (!gl) return;

    const vertexSource = `
      attribute vec2 a_pos;
      void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
    `;

    const fragmentSource = `
      precision highp float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_ptr;
      uniform float u_scroll;

      mat2 rot(float a) {
        float c = cos(a), s = sin(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        vec2 p = (gl_FragCoord.xy * 2.0 - u_res) / min(u_res.x, u_res.y);
        vec2 center = vec2(u_ptr.x * 0.045, 0.40 + u_ptr.y * 0.03 - u_scroll * 0.08);
        vec2 q = p - center;
        float r = length(q);
        float R = 0.60;

        vec3 col = vec3(0.0);
        float alpha = 0.0;

        // ambient violet halo
        float halo = exp(-r * 2.0) * 0.34;
        col += vec3(0.30, 0.20, 0.78) * halo;
        alpha += halo * 0.8;

        // tilted orbit rings
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec2 e = rot(0.42 * sin(u_time * 0.22 + fi * 1.7) + fi * 0.55) * q;
          e.y *= 1.85 + fi * 0.34;
          float d = abs(length(e) - (0.72 + fi * 0.10));
          float w = 0.0032 + fi * 0.0012;
          float ring = smoothstep(w, 0.0, d);
          vec3 rc = mix(vec3(0.72, 1.0, 0.33), vec3(0.48, 0.36, 1.0), fi / 2.0);
          col += rc * ring * (0.55 - fi * 0.12);
          alpha += ring * (0.5 - fi * 0.1);
        }

        // rotating wireframe sphere
        if (r < R) {
          float z = sqrt(max(0.0, R * R - r * r));
          vec3 n = normalize(vec3(q / R, z / R));

          float yaw = u_time * 0.20 + u_ptr.x * 0.65;
          float pitch = 0.38 + u_ptr.y * 0.28 + sin(u_time * 0.13) * 0.08;
          n.xz = rot(yaw) * n.xz;
          n.yz = rot(pitch) * n.yz;

          float lon = atan(n.z, n.x);
          float lat = asin(clamp(n.y, -1.0, 1.0));

          float gx = abs(fract(lon / 6.2831853 * 20.0 + 0.5) - 0.5);
          float gy = abs(fract(lat / 3.14159265 * 11.0 + 0.5) - 0.5);
          float line = max(smoothstep(0.095, 0.0, gx), smoothstep(0.075, 0.0, gy));

          float nx = abs(fract(lon / 6.2831853 * 20.0 + 0.5) - 0.5);
          float ny = abs(fract(lat / 3.14159265 * 11.0 + 0.5) - 0.5);
          float dots = smoothstep(0.035, 0.0, length(vec2(nx, ny)));

          float depth = clamp(z / R, 0.0, 1.0);
          float rim = pow(1.0 - depth, 2.4);

          col = vec3(0.035, 0.045, 0.10)
              + vec3(0.36, 0.24, 0.86) * (0.25 * (1.0 - depth))
              + vec3(0.02, 0.05, 0.04) * sin(lat * 40.0 + u_time) * 0.15;
          alpha = 0.93;

          col += vec3(0.72, 1.0, 0.33) * line * (0.28 + rim * 0.75);
          col += vec3(0.72, 1.0, 0.33) * rim * 0.55;
          col += vec3(0.80, 1.0, 0.60) * dots * 0.85;
        }

        // soft outer lime echo
        float echo = smoothstep(0.018, 0.0, abs(r - (R + 0.035)));
        col += vec3(0.72, 1.0, 0.33) * echo * 0.35;
        alpha += echo * 0.3;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    }

    const vs = compile(gl.VERTEX_SHADER, vertexSource);
    const fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, "a_pos");
    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uPtr = gl.getUniformLocation(program, "u_ptr");
    const uScroll = gl.getUniformLocation(program, "u_scroll");

    canvas.dataset.renderer = "webgl";

    let width = 0;
    let height = 0;
    let raf = 0;
    let heroVisible = true;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let lastFrame = -Infinity;
    const coarse = !window.matchMedia("(pointer: fine)").matches;
    const frameInterval = 1000 / (coarse ? 24 : 30);

    function shouldAnimate() {
      return !reducedMotion && heroVisible && !document.hidden;
    }

    function syncAnimation() {
      if (shouldAnimate() && !raf) raf = requestAnimationFrame(draw);
      else if (!shouldAnimate() && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    function draw(now, force = false) {
      raf = 0;
      if (!width || !height) return;
      if (!force && !shouldAnimate()) return;
      if (!force && now - lastFrame < frameInterval - 1) {
        syncAnimation();
        return;
      }
      lastFrame = now;

      currentX += (targetX - currentX) * 0.07;
      currentY += (targetY - currentY) * 0.07;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, reducedMotion ? 0.6 : now * 0.001);
      gl.uniform2f(uPtr, currentX, currentY);
      gl.uniform1f(uScroll, Math.min(window.scrollY / 700, 1));

      gl.drawArrays(gl.TRIANGLES, 0, 3);

      syncAnimation();
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, coarse ? 0.9 : 1.25,
        Math.sqrt(420000 / (rect.width * rect.height)));
      width = rect.width;
      height = rect.height;
      const pixelWidth = Math.max(1, Math.round(width * ratio));
      const pixelHeight = Math.max(1, Math.round(height * ratio));
      if (canvas.width === pixelWidth && canvas.height === pixelHeight && lastFrame !== -Infinity) return;
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      if (raf) cancelAnimationFrame(raf);
      draw(performance.now(), true);
    }

    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        heroVisible = entries[0].isIntersecting;
        syncAnimation();
      }, { threshold: 0.01 }).observe(hero);
    }

    hero.addEventListener("pointermove", event => {
      const rect = hero.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { targetX = 0; targetY = 0; }, { passive: true });

    document.addEventListener("visibilitychange", syncAnimation);

    resize();
  })();

  /* Tilt + spotlight */
  (function initTilt() {
    if (reducedMotion || !window.matchMedia("(pointer: fine)").matches) return;

    const card = document.querySelector(".portrait-card");
    const stage = document.querySelector(".hero-visual");
    if (card && stage) {
      stage.addEventListener("pointermove", event => {
        const rect = stage.getBoundingClientRect();
        const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        const clamp = v => Math.max(-1, Math.min(1, v));
        card.classList.add("is-tilting");
        card.style.transform = `perspective(1000px) rotateX(${(-clamp(dy) * 5).toFixed(2)}deg) rotateY(${(clamp(dx) * 6).toFixed(2)}deg) translateY(-4px)`;
      }, { passive: true });
      stage.addEventListener("pointerleave", () => {
        card.classList.remove("is-tilting");
        card.style.transform = "";
      });
    }

    document.querySelectorAll(".project, .capability, .stack-group, .contact-card").forEach(el => {
      el.addEventListener("pointermove", event => {
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
      }, { passive: true });
    });
  })();

  /* Interactive oc-pilot terminal */
  (function initTerminal() {
    const root = document.getElementById("ocTerminal");
    const body = document.getElementById("ocTerminalBody");
    const output = document.getElementById("ocTerminalOutput");
    const form = document.getElementById("ocTerminalForm");
    const input = document.getElementById("ocTerminalInput");
    if (!root || !body || !output || !form || !input) return;

    const history = [];
    let historyIndex = 0;

    const scrollDown = () => { body.scrollTop = body.scrollHeight; };

    function addLine(content, cls = "term-line") {
      const line = document.createElement("div");
      line.className = cls;
      line.innerHTML = content;
      output.appendChild(line);
      scrollDown();
    }

    function echo(command) {
      const line = document.createElement("div");
      line.className = "term-line";
      const prompt = document.createElement("span");
      prompt.className = "term-prompt";
      prompt.textContent = "❯ ";
      line.appendChild(prompt);
      line.appendChild(document.createTextNode(command));
      output.appendChild(line);
    }

    const preflight = [
      '<span class="term-muted">Inspecting staged changes...</span>',
      "&nbsp;",
      '<span class="term-ok">✓</span> secrets <span class="term-muted">.............. no leaked credentials</span>',
      '<span class="term-ok">✓</span> dependencies <span class="term-muted">......... no risky changes</span>',
      '<span class="term-warning">!</span> test-guard <span class="term-muted">........... assertion weakened</span>',
      '<span class="term-ok">✓</span> boundaries <span class="term-muted">........... architecture respected</span>',
      "&nbsp;",
      '<span class="term-info">next:</span> <span class="term-command">oc-pilot test guard --staged</span>',
      '<span class="term-muted">AI Hygiene Score</span> <span class="term-command">87 / 100</span>'
    ];

    const commands = {
      help: [
        '<span class="term-info">Доступные команды:</span>',
        '  <span class="term-command">npx oc-pilot check preflight --staged</span> <span class="term-muted">– проверка изменений</span>',
        '  <span class="term-command">oc-pilot test guard --staged</span> <span class="term-muted">– проверка тестов</span>',
        '  <span class="term-command">oc-pilot --version</span> <span class="term-muted">– версия инструмента</span>',
        '  <span class="term-command">services</span> <span class="term-muted">– услуги и цены</span>',
        '  <span class="term-command">projects</span> <span class="term-muted">– кейсы и продукты</span>',
        '  <span class="term-command">contact</span> <span class="term-muted">– как связаться</span>',
        '  <span class="term-command">neofetch</span> <span class="term-muted">– кратко о системе</span>',
        '  <span class="term-command">jp</span> <span class="term-muted">– японские заметки</span>',
        '  <span class="term-command">俳句</span> <span class="term-muted">/ haiku – хайку</span>',
        '  <span class="term-command">桜</span> <span class="term-muted">/ sakura – цветение сакуры</span>',
        '  <span class="term-command">zen</span> <span class="term-muted">– режим дзен</span>',
        '  <span class="term-command">clear</span> <span class="term-muted">– очистить вывод</span>'
      ],
      whoami: [
        '<span class="term-ok">Nikki</span> – делаю сайты, CRM, сервисы и автоматизацию под ключ.',
        'Remote · UTC+3 · открыт для новых проектов'
      ],
      ls: [
        'oc-pilot/    NikkiNet/    sablegrit/    portfolio/'
      ],
      services: [
        '<span class="term-info">Что можно заказать:</span>',
        '  лендинг ............. <span class="term-ok">от 9 000 ₽</span> · 3–5 дней',
        '  сайт / каталог ...... <span class="term-ok">от 25 000 ₽</span> · 1–2 недели',
        '  CRM под ключ ........ <span class="term-ok">от 20 000 ₽</span> · 5–14 дней',
        '  бот / автоматизация . <span class="term-ok">от 10 000 ₽</span> · 2–7 дней',
        '  веб-приложение ...... <span class="term-ok">от 40 000 ₽</span> · от 3 недель',
        '  MVP для стартапа .... <span class="term-ok">от 50 000 ₽</span> · от 2 недель',
        '  DevOps / защита / AI  <span class="term-ok">от 15 000 ₽</span>',
        '  поддержка и правки .. <span class="term-ok">от 5 000 ₽</span>',
        '<span class="term-muted">Оценка бесплатно · кнопка «Обсудить проект»</span>'
      ],
      projects: [
        '<span class="term-ok">oc-pilot</span> <span class="term-muted">–</span> проверка качества и безопасности кода с AI',
        '<span class="term-ok">NikkiNet</span> <span class="term-muted">–</span> стабильный доступ к сети для Windows',
        '<span class="term-ok">Sablegrit</span> <span class="term-muted">–</span> локальная OSINT-платформа на Rust для досье и расследований',
        '<span class="term-muted">github.com/MyNameIsNikki</span>'
      ],
      contact: [
        'email:    <span class="term-command">aleynikovnv@mail.ru</span>',
        'telegram: <span class="term-command">@Nikki_Commercial</span>',
        'github:   <span class="term-command">github.com/MyNameIsNikki</span>'
      ],
      "oc-pilot test guard --staged": [
        '<span class="term-info">Running test guard...</span>',
        '<span class="term-warning">!</span> src/utils/parser.test.ts <span class="term-muted">– assertion weakened</span>',
        '<span class="term-muted">suggested fix: restore expect(result).toEqual(expected)</span>',
        '<span class="term-ok">✓</span> guard report written'
      ],
      "oc-pilot --version": [
        '<span class="term-ok">oc-pilot 1.4.0</span> <span class="term-muted">· Node.js 22+ · TypeScript ESM · MCP</span>'
      ],
      neofetch: [
        '<span class="term-ok">   ▲    </span>  <span class="term-command">nikki@portfolio</span>',
        '<span class="term-ok">  ▲ ▲   </span>  <span class="term-muted">────────────────────</span>',
        '<span class="term-ok"> ▲   ▲  </span>  <span class="term-info">OS:</span> Nikkix · Full-Stack Edition',
        '<span class="term-ok">▲     ▲ </span>  <span class="term-info">Kernel:</span> 3 курс ЮФУ',
        '<span class="term-ok">▲▲▲▲▲▲▲▲</span>  <span class="term-info">Shell:</span> zsh 5.9',
        '          <span class="term-info">DE:</span> Ink + Lime',
        '          <span class="term-info">Lang:</span> TypeScript · Python · 中文 A2',
        '          <span class="term-info">Tracks:</span> Dev · Infra · Security · ML · Growth',
        '          <span class="term-info">Theme:</span> Lime on Ink [dark]',
        '          <span class="term-info">Uptime:</span> Open to work · Remote · UTC+3'
      ],
      jp: [
        '<span class="term-jp">こんにちは、ニッキです。</span> <span class="term-muted">– привет, я Никки.</span>',
        '<span class="term-jp">プロダクト・インフラ・防御</span> <span class="term-muted">– продукт, инфраструктура, защита.</span>',
        '<span class="term-muted">Ещё: neofetch · 俳句 · 桜 · zen</span>'
      ],
      "俳句": [
        '<span class="term-jp">古池や蛙飛び込む水の音</span>',
        '<span class="term-muted">– Басё: старый пруд, лягушка прыгает, всплеск воды.</span>',
        '&nbsp;',
        'код собирается · тесты зелёные –',
        'тишина в терминале...',
        '<span class="term-muted">– хайку дежурного инженера</span>'
      ],
      sakura: [
        '<span class="term-jp">桜</span> <span class="term-muted">– 花見 начался, лепестки уже в воздухе.</span>',
        '<span class="term-jp">さまざまの事おもひ出す桜かな</span>',
        '<span class="term-muted">– Басё: о стольком заставляют вспомнить цветущие вишни.</span>'
      ],
      zen: [
        '<span class="term-jp">禅</span> <span class="term-muted">– не трогай работающий код без причины.</span>',
        '<span class="term-muted">Когда тесты зелёные, не ищи приключений в пятницу вечером.</span>'
      ],
      sudo: [
        '<span class="term-warning">Permission denied:</span> only Nikki has root here.'
      ]
    };

    const aliases = {
      "npx oc-pilot check preflight --staged": "npx oc-pilot check preflight --staged",
      "preflight": "npx oc-pilot check preflight --staged",
      "check": "npx oc-pilot check preflight --staged",
      "oc-pilot test guard --staged": "oc-pilot test guard --staged",
      "guard": "oc-pilot test guard --staged",
      "version": "oc-pilot --version",
      "oc-pilot --version": "oc-pilot --version",
      "nf": "neofetch",
      "neofetch": "neofetch",
      "services": "services",
      "service": "services",
      "prices": "services",
      "услуги": "services",
      "цены": "services",
      "заказ": "services",
      "こんにちは": "jp",
      "jp": "jp",
      "俳句": "俳句",
      "haiku": "俳句",
      "хайку": "俳句",
      "sakura": "sakura",
      "сакура": "sakura",
      "桜": "sakura",
      "花見": "sakura",
      "はなみ": "sakura",
      "hanami": "sakura",
      "禅": "zen",
      "zen": "zen"
    };

    function run(raw) {
      const command = raw.trim();
      if (!command) return;

      echo(command);
      history.push(command);
      historyIndex = history.length;

      const lower = command.toLowerCase();

      if (lower === "clear" || lower === "cls") {
        output.innerHTML = "";
        scrollDown();
        return;
      }

      if (lower === "hello" || lower === "hi" || lower === "привет") {
        addLine('<span class="term-ok">Привет!</span> <span class="term-jp">こんにちは</span> – набери <span class="term-command">help</span>, чтобы увидеть команды.');
        return;
      }

      if (aliases[lower] === "npx oc-pilot check preflight --staged" || /^oc-pilot check/.test(lower)) {
        preflight.forEach(line => addLine(line));
        return;
      }

      const key = aliases[lower] || lower;
      if (commands[key]) {
        commands[key].forEach(line => addLine(line));
        if (key === "sakura") window.dispatchEvent(new CustomEvent("sakura:burst"));
        return;
      }

      addLine(`<span class="term-warning">command not found:</span> ${escapeHtml(command)} <span class="term-muted">· введите help</span>`);
    }

    function escapeHtml(value) {
      return value.replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      })[ch]);
    }

    form.addEventListener("submit", event => {
      event.preventDefault();
      const value = input.value;
      input.value = "";
      run(value);
    });

    input.addEventListener("keydown", event => {
      if (event.key === "ArrowUp") {
        if (!history.length) return;
        event.preventDefault();
        historyIndex = Math.max(0, historyIndex - 1);
        input.value = history[historyIndex] || "";
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        historyIndex = Math.min(history.length, historyIndex + 1);
        input.value = history[historyIndex] || "";
      }
    });

    root.addEventListener("click", event => {
      if (event.target === input) return;
      if (window.getSelection && String(window.getSelection()).length) return;
      input.focus({ preventScroll: true });
    });
  })();

  /* Command palette */
  (function initPalette() {
    const palette = document.getElementById("palette");
    const input = document.getElementById("paletteInput");
    const list = document.getElementById("paletteList");
    const openButton = document.getElementById("paletteOpen");
    if (!palette || !input || !list) return;

    const main = document.getElementById("main");
    const footer = document.querySelector(".footer");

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
      }, 2200);
    }

    function goTo(hash) {
      const target = document.querySelector(hash);
      if (!target) return;
      target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", hash);
    }

    const items = [
      { label: "Боли бизнеса", kind: "секция", keywords: "pains боли проблемы бизнес стартап клиенты заявки потеря заявок 課題 かだい", run: () => goTo("#pains") },
      { label: "Услуги и цены", kind: "секция", keywords: "services услуги цены стоимость заказать сайт лендинг crm бот автоматизация mvp поддержка サービス さーびす", run: () => goTo("#services") },
      { label: "Кейсы и проекты", kind: "секция", keywords: "projects кейсы работы портфолио oc-pilot nikkinet sablegrit プロジェクト ぷろじぇくと", run: () => goTo("#projects") },
      { label: "Заказать CRM", kind: "действие", keywords: "crm amo амо битрикс битрикс24 продажи воронка внедрение 営業 えいぎょう", run: () => { const btn = [...document.querySelectorAll(".open-contact")].find(b => (b.dataset.service || "").startsWith("CRM")); if (btn) btn.click(); } },
      { label: "Как я работаю", kind: "секция", keywords: "process процесс этапы как работаю сроки оплата 流れ ながれ", run: () => goTo("#process") },
      { label: "Обо мне", kind: "секция", keywords: "about обо мне кто такой 私について わたし", run: () => goTo("#about") },
      { label: "Технологии", kind: "секция", keywords: "stack стек технологии навыки 技術スタック すたっく", run: () => goTo("#stack") },
      { label: "Частые вопросы", kind: "секция", keywords: "faq вопросы ответы цена сроки 質問 しつもん", run: () => goTo("#faq") },
      { label: "Резюме", kind: "секция", keywords: "resume cv резюме 履歴書 りれきしょ", run: () => goTo("#resume") },
      { label: "Контакты", kind: "секция", keywords: "contact контакты связаться 連絡先 れんらく", run: () => goTo("#contact") },
      { label: "Обсудить проект", kind: "действие", keywords: "offer hire заказ нанять письмо смета contact 提案 ていあん", run: () => { const btn = document.querySelector(".nav-cta.open-contact") || document.querySelector(".open-contact"); if (btn) btn.click(); } },
      { label: "Скопировать email", kind: "aleynikovnv@mail.ru", keywords: "copy email почта почта скопировать めーる こぴー", run: async () => { const ok = await copyText("aleynikovnv@mail.ru"); notify(ok ? "Email скопирован" : "Не удалось скопировать email"); } },
      { label: "Скопировать ссылку на резюме", kind: "ссылка", keywords: "copy resume link резюме ссылка 履歴書 りれきしょ こぴー", run: async () => { const url = `${window.location.href.split("#")[0]}#resume`; const ok = await copyText(url); notify(ok ? "Ссылка на резюме скопирована" : "Не удалось скопировать ссылку"); } },
      { label: "Устроить цветение сакуры", kind: "桜", keywords: "sakura сакура さくら цветение лепестки hanami 桜 はな はなみ", run: () => { window.dispatchEvent(new CustomEvent("sakura:burst")); notify("Лепестки сакуры уже в воздухе"); } },
      { label: "Открыть Telegram", kind: "@Nikki_Commercial", keywords: "telegram tg телеграм написать てれぐらむ", run: () => window.open("https://t.me/Nikki_Commercial", "_blank", "noopener") },
      { label: "Открыть VK", kind: "vk.ru/aley.nikki", keywords: "vk вк вконтакте написать ぶいけー", run: () => window.open("https://vk.ru/aley.nikki", "_blank", "noopener") },
      { label: "Скопировать номер для MAX", kind: "+7 928 355-07-77", keywords: "max макс мессенджер номер телефон написать скопировать まっくす", run: async () => { const ok = await copyText("+79283550777"); notify(ok ? "Номер для MAX скопирован: +7 928 355-07-77" : "Не удалось скопировать. Номер для MAX: +7 928 355-07-77"); } },
      { label: "Открыть GitHub", kind: "MyNameIsNikki", keywords: "github гитхаб код репозитории ぎっとはぶ", run: () => window.open("https://github.com/MyNameIsNikki", "_blank", "noopener") },
      { label: "Написать на почту", kind: "mailto", keywords: "email почта написать письмо めーる", run: () => { window.location.href = "mailto:aleynikovnv@mail.ru"; } }
    ];

    let filtered = items;
    let active = 0;
    let lastFocus = null;
    let open = false;

    function render() {
      list.innerHTML = "";
      if (active >= filtered.length) active = Math.max(0, filtered.length - 1);

      filtered.forEach((item, index) => {
        const li = document.createElement("li");
        li.className = "palette-item";
        li.id = `palette-opt-${index}`;
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(index === active));

        const label = document.createElement("span");
        label.textContent = item.label;
        const kind = document.createElement("span");
        kind.className = "palette-kind";
        kind.textContent = item.kind;

        li.append(label, kind);
        li.addEventListener("click", () => execute(index));
        li.addEventListener("pointermove", () => {
          if (active === index) return;
          active = index;
          updateActive();
        });
        list.appendChild(li);
      });

      input.setAttribute("aria-activedescendant", filtered.length ? `palette-opt-${active}` : "");
    }

    function updateActive() {
      [...list.children].forEach((li, index) => {
        li.setAttribute("aria-selected", String(index === active));
      });
      input.setAttribute("aria-activedescendant", filtered.length ? `palette-opt-${active}` : "");
      const current = list.children[active];
      if (current && current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
    }

    function execute(index) {
      const item = filtered[index];
      if (!item) return;
      closePalette();
      window.setTimeout(() => item.run(), 0);
    }

    function setInert(value) {
      [main, footer].forEach(el => { if (el) el.inert = value; });
    }

    function openPalette() {
      if (open) return;
      if (document.getElementById("contactModal")?.classList.contains("open")) return;
      open = true;
      lastFocus = document.activeElement;
      palette.classList.add("open");
      palette.setAttribute("aria-hidden", "false");
      document.body.classList.add("modal-open");
      setInert(true);
      input.value = "";
      filtered = items;
      active = 0;
      render();
      window.setTimeout(() => input.focus(), 40);
    }

    function closePalette() {
      if (!open) return;
      open = false;
      palette.classList.remove("open");
      palette.setAttribute("aria-hidden", "true");
      document.body.classList.remove("modal-open");
      setInert(false);
      if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    }

    function applyFilter() {
      const query = input.value.trim().toLowerCase();
      filtered = !query ? items : items.filter(item =>
        `${item.label} ${item.kind} ${item.keywords}`.toLowerCase().includes(query)
      );
      active = 0;
      render();
    }

    input.addEventListener("input", applyFilter);

    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!filtered.length) return;
        active = (active + 1) % filtered.length;
        updateActive();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (!filtered.length) return;
        active = (active - 1 + filtered.length) % filtered.length;
        updateActive();
      } else if (event.key === "Enter") {
        event.preventDefault();
        execute(active);
      } else if (event.key === "Escape") {
        event.preventDefault();
        closePalette();
      } else if (event.key === "Tab") {
        event.preventDefault();
      }
    });

    palette.querySelectorAll("[data-close-palette]").forEach(el => {
      el.addEventListener("click", closePalette);
    });

    if (openButton) openButton.addEventListener("click", openPalette);

    document.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) closePalette();
        else openPalette();
      }
    });
  })();

  /* Sakura – procedural falling petals on a fixed canvas. */
  (function initSakura() {
    const canvas = document.getElementById("sakuraCanvas");
    const hero = document.querySelector(".hero");
    if (!canvas || !hero) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const TAU = Math.PI * 2;
    const colors = [
      { fill: "rgba(255,214,224,", stroke: "rgba(255,143,171," },
      { fill: "rgba(255,183,197,", stroke: "rgba(255,143,171," },
      { fill: "rgba(255,143,171,", stroke: "rgba(227,66,52," },
      { fill: "rgba(255,240,244,", stroke: "rgba(255,183,197," }
    ];

    const rand = (min, max) => min + Math.random() * (max - min);
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let lastPaint = -Infinity;
    let heroVisible = true;
    let wind = 0;
    let pointerX = 0.5;
    const petals = [];

    function spawn(fromTop, burst) {
      const edge = width < 640 ? 0.85 : 1;
      return {
        x: rand(-60, width + 60),
        y: fromTop ? rand(-height * 0.25, -24) : rand(-20, height),
        size: rand(5, 10) * edge,
        vy: burst ? rand(75, 160) : rand(24, 54) * edge,
        vx: rand(-14, 14),
        rot: rand(0, TAU),
        vr: rand(-1.3, 1.3),
        flip: rand(0, TAU),
        vf: rand(0.7, 1.9),
        swayAmp: rand(8, 26),
        swaySpeed: rand(0.35, 0.9),
        phase: rand(0, TAU),
        alpha: burst ? rand(0.55, 0.9) : rand(0.32, 0.78),
        color: Math.floor(rand(0, colors.length)),
        burst: Boolean(burst)
      };
    }

    function drawPetal(p) {
      const s = p.size;
      const c = colors[p.color];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const flip = Math.cos(p.flip);
      const sx = Math.abs(flip) < 0.14 ? (flip < 0 ? -0.14 : 0.14) : flip;
      ctx.scale(sx, 1);

      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.95, -s * 0.55, s * 0.72, s * 0.5, s * 0.14, s);
      ctx.quadraticCurveTo(s * 0.04, s * 0.72, 0, s * 0.58);
      ctx.quadraticCurveTo(-s * 0.04, s * 0.72, -s * 0.14, s);
      ctx.bezierCurveTo(-s * 0.72, s * 0.5, -s * 0.95, -s * 0.55, 0, -s);
      ctx.closePath();

      ctx.fillStyle = `${c.fill}${p.alpha.toFixed(2)})`;
      ctx.fill();
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = `${c.stroke}${(p.alpha * 0.75).toFixed(2)})`;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(0, s * 0.42);
      ctx.strokeStyle = `${c.stroke}${(p.alpha * 0.35).toFixed(2)})`;
      ctx.stroke();
      ctx.restore();
    }

    function countForWidth() {
      return width < 640 ? 8 : width < 1100 ? 12 : 18;
    }

    function drawStatic() {
      ctx.clearRect(0, 0, width, height);
      const wanted = width < 640 ? 10 : width < 1100 ? 14 : 20;
      while (petals.length < wanted) petals.push(spawn(false, false));
      petals.length = wanted;
      petals.forEach(p => {
        p.x = Math.max(-20, Math.min(width + 20, p.x));
        p.y = Math.max(-20, Math.min(height + 20, p.y));
        drawPetal(p);
      });
    }

    function step(now) {
      raf = 0;
      if (now - lastPaint < 1000 / 30 - 1) {
        syncAnimation();
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.08) : 0;
      last = now;
      lastPaint = now;

      const target = finePointer ? (pointerX - 0.5) * 44 : 0;
      wind += (target - wind) * Math.min(1, dt * 1.6);
      const gust = wind + Math.sin(now * 0.00018) * 9;

      ctx.clearRect(0, 0, width, height);

      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        if (!heroVisible && !p.burst) continue;
        p.phase += dt * p.swaySpeed;
        p.x += (p.vx + Math.sin(p.phase) * p.swayAmp + gust) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.flip += p.vf * dt;

        if (p.y > height + 40 || p.x < -110 || p.x > width + 110) {
          if (p.burst) {
            petals.splice(i, 1);
            continue;
          }
          Object.assign(p, spawn(true, false));
        }
        drawPetal(p);
      }

      syncAnimation();
    }

    function syncAnimation() {
      const active = !reducedMotion && !document.hidden &&
        (heroVisible || petals.some(p => p.burst));
      if (active && !raf) {
        raf = requestAnimationFrame(step);
      } else if (!active && !reducedMotion) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
        ctx.clearRect(0, 0, width, height);
      }
    }

    function spawnBurst(amount) {
      if (!width || !height || reducedMotion) return;
      const available = Math.max(0, (finePointer ? 46 : 24) - petals.length);
      const n = Math.min(amount, available);
      for (let i = 0; i < n; i++) {
        const p = spawn(true, true);
        p.y = rand(-height * 0.1, height * 0.35);
        p.x = rand(-30, width + 30);
        petals.push(p);
      }
      syncAnimation();
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, finePointer ? 1 : 0.85,
        Math.sqrt(1000000 / Math.max(1, width * height)));
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      if (reducedMotion) {
        drawStatic();
        return;
      }

      const wanted = countForWidth();
      const bursts = petals.filter(p => p.burst);
      const regular = petals.filter(p => !p.burst);
      if (regular.length > wanted) regular.length = wanted;
      while (regular.length < wanted) regular.push(spawn(false, false));
      petals.length = 0;
      petals.push(...regular, ...bursts);

      syncAnimation();
    }

    let resizeQueued = false;
    window.addEventListener("resize", () => {
      if (resizeQueued) return;
      resizeQueued = true;
      requestAnimationFrame(() => {
        resizeQueued = false;
        resize();
      });
    }, { passive: true });

    if (finePointer && !reducedMotion) {
      window.addEventListener("pointermove", event => {
        pointerX = event.clientX / Math.max(1, width);
      }, { passive: true });
      document.documentElement.addEventListener("pointerleave", () => { pointerX = 0.5; });
    }

    window.addEventListener("sakura:burst", () => spawnBurst(28));

    if (!reducedMotion && "IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        heroVisible = entry.isIntersecting;
        syncAnimation();
      }).observe(hero);
    }
    document.addEventListener("visibilitychange", syncAnimation);

    resize();
  })();

  /* Animated proof counters */
  (function initCounters() {
    const bar = document.querySelector(".proof-bar");
    const numbers = [...document.querySelectorAll(".proof-number")];
    if (!bar || !numbers.length || reducedMotion || !("IntersectionObserver" in window)) return;

    const targets = numbers.map(el => {
      const value = parseInt(el.textContent, 10);
      if (!Number.isFinite(value) || !el.firstChild || el.firstChild.nodeType !== 3) return null;
      return { el, node: el.firstChild, value, original: el.firstChild.nodeValue };
    }).filter(Boolean);
    if (!targets.length) return;

    let played = false;
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting || played) return;
      played = true;
      observer.disconnect();

      const start = performance.now();
      const duration = 1100;
      const ease = t => 1 - Math.pow(1 - t, 3);

      function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = ease(progress);
        targets.forEach(item => {
          item.node.nodeValue = String(Math.round(item.value * eased));
        });
        if (progress < 1) requestAnimationFrame(tick);
        else targets.forEach(item => { item.node.nodeValue = item.original; });
      }
      requestAnimationFrame(tick);
    }, { threshold: 0.4 });

    observer.observe(bar);
  })();

  /* Static wireframe for browsers without efficient WebGL. */
  (function initOrb() {
    const canvas = document.getElementById("orbCanvas");
    const hero = document.querySelector(".hero");
    if (!canvas || !hero) return;
    if (canvas.dataset.renderer === "webgl") return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    function drawOrb(width, height) {
      const cx = width * 0.5;
      const cy = height * 0.3;
      const radius = Math.min(width * 0.36, 200, height * 0.3);
      const spin = 0.4;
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
          const depth = y * 0.25 + z * 0.9;
          const scale = 3.2 / (3.2 + depth * 0.55);
          points.push({
            x: cx + x * radius * scale,
            y: cy + y * radius * scale,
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

    }

    function resizeOrb() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const { width, height } = rect;
      const ratio = Math.min(window.devicePixelRatio || 1, 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawOrb(width, height);
    }

    if ("ResizeObserver" in window) new ResizeObserver(resizeOrb).observe(canvas);
    else window.addEventListener("resize", resizeOrb);

    if (!("ResizeObserver" in window)) resizeOrb();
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

    function openModal(trigger) {
      opener = document.activeElement;
      const typeSelect = form ? form.querySelector("#contactType") : null;
      const wanted = trigger && trigger.dataset ? trigger.dataset.service : "";
      if (typeSelect && wanted) {
        const match = [...typeSelect.options].find(opt => opt.textContent.trim() === wanted);
        if (match) typeSelect.value = match.value || match.textContent;
      }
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
      button.addEventListener("click", () => openModal(button));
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

    let sending = false;
    const submitButton = form.querySelector(".form-submit");
    const submitLabel = form.querySelector(".form-submit-label");
    const setSending = value => {
      sending = value;
      if (submitButton) submitButton.disabled = value;
      if (submitLabel) submitLabel.textContent = value ? "Отправляю…" : "Отправить заявку";
    };

    function buildLetter() {
      const data = new FormData(form);
      const name = String(data.get("name") || "").trim();
      const company = String(data.get("company") || "").trim() || "не указана";
      const type = String(data.get("type") || "Заказ сайта или сервиса");
      const budget = String(data.get("budget") || "Пока не знаю – нужна оценка");
      const contact = String(data.get("contact") || "").trim();
      const message = String(data.get("message") || "").trim();

      const subject = `Заказ: ${type} – ${name}`;
      const body = [
        "Здравствуйте, Nikki!",
        "",
        `Меня зовут ${name}.`,
        `Компания / проект: ${company}`,
        `Что нужно сделать: ${type}`,
        `Ориентировочный бюджет: ${budget}`,
        `Контакт для ответа: ${contact}`,
        "",
        "О задаче:",
        message,
        "",
        "Письмо составлено на сайте-портфолио."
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

    function buildPayload() {
      const data = new FormData(form);
      const { subject } = buildLetter();
      return {
        name: String(data.get("name") || "").trim(),
        company: String(data.get("company") || "").trim() || "не указана",
        contact: String(data.get("contact") || "").trim(),
        type: String(data.get("type") || "Заказ сайта или сервиса"),
        budget: String(data.get("budget") || "Пока не знаю – нужна оценка"),
        message: String(data.get("message") || "").trim(),
        _subject: subject,
        _gotcha: String(data.get("_gotcha") || "")
      };
    }

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (sending) return;
      if (!form.reportValidity()) {
        setStatus("Заполните обязательные поля: имя, контакт и описание задачи.", true);
        return;
      }

      const { subject, body } = buildLetter();
      const mailto = `mailto:aleynikovnv@mail.ru?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      setSending(true);
      setStatus("Отправляю заявку…");

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch("https://flowform.to/aleynikovnv@mail.ru", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify(buildPayload()),
          signal: controller.signal
        });
        let result = {};
        try { result = await response.json(); } catch { result = {}; }
        if (!response.ok || String(result.success) !== "true") {
          throw new Error(result.message || `HTTP ${response.status}`);
        }
        form.reset();
        setStatus("Заявка отправлена. Отвечу в течение дня – обычно быстрее.");
      } catch (error) {
        setStatus("Не удалось отправить автоматически. Открываю почтовое приложение – если оно не открылось, скопируйте письмо кнопкой рядом.", true);
        window.location.href = mailto;
      } finally {
        window.clearTimeout(timeout);
        setSending(false);
      }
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
          ? "Письмо скопировано – вставьте его в почту, Telegram, VK или MAX."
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
