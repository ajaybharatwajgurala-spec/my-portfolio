(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ------------------------------------------------------------------ *
   * 1. Custom cursor: dot + ring + spider-web particle canvas
   * ------------------------------------------------------------------ */
  function initCursor() {
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const dot = $(".cursor-dot");
    const ring = $(".cursor-ring");
    const canvas = $("#spider-web-cursor-canvas");
    if (!dot || !ring || !canvas) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let ringFrame = null;

    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.left = `${mouseX}px`;
      dot.style.top = `${mouseY}px`;
    };
    window.addEventListener("mousemove", onMove);

    (function animateRing() {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      ring.style.left = `${ringX}px`;
      ring.style.top = `${ringY}px`;
      ringFrame = requestAnimationFrame(animateRing);
    })();

    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const particles = [];

    const spawnParticle = (e) => {
      if (Math.random() < 0.55) {
        particles.push({
          x: e.clientX,
          y: e.clientY,
          vx: (Math.random() - 0.5) * 0.9,
          vy: (Math.random() - 0.5) * 0.9,
          life: 1,
          decay: 0.018 + 0.02 * Math.random(),
          size: 2 + 2 * Math.random(),
        });
        if (particles.length > 32) particles.shift();
      }
    };
    window.addEventListener("mousemove", spawnParticle);

    const burst = (e) => {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const speed = 2 + 4 * Math.random();
        particles.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.035,
          size: 3,
        });
      }
    };
    window.addEventListener("mousedown", burst);

    let particleFrame;
    (function draw() {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          i--;
          continue;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(232, 0, 26, ${0.85 * p.life})`;
        ctx.fill();

        const distToCursor = Math.hypot(mouseX - p.x, mouseY - p.y);
        if (distToCursor < 190) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouseX, mouseY);
          ctx.strokeStyle = `rgba(232, 0, 26, ${(1 - distToCursor / 190) * p.life * 0.75})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dist = Math.hypot(q.x - p.x, q.y - p.y);
          if (dist < 140) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - dist / 140) * Math.min(p.life, q.life) * 0.4})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }
      particleFrame = requestAnimationFrame(draw);
    })();

    const hoverables = $$(
      "a, button, .project-card, .cert-card, .qr-card, .tool-card, .service-card, .shimmer-btn, .view-all-link, .pillar-card"
    );
    const hoverOn = () => {
      dot.classList.add("hovered");
      ring.classList.add("hovered");
    };
    const hoverOff = () => {
      dot.classList.remove("hovered");
      ring.classList.remove("hovered");
    };
    hoverables.forEach((el) => {
      el.addEventListener("mouseenter", hoverOn);
      el.addEventListener("mouseleave", hoverOff);
    });
  }

  /* ------------------------------------------------------------------ *
   * 2. Scroll-driven hero canvas (192-frame sequence)
   * ------------------------------------------------------------------ */
  function initHeroCanvas() {
    const canvas = $("#hero-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    const TOTAL_FRAMES = 192;
    const images = new Array(TOTAL_FRAMES);
    let targetFrame = 0;
    let currentFrame = 0;
    let drawnFrame = -1;
    let rafId;

    const frameUrl = (index) => {
      const num = String(index + 1).padStart(3, "0");
      return `frames/frame_${num}.webp`;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      drawnFrame = -1;
    };

    const findNearestLoaded = (index) => {
      if (images[index] && images[index].complete && images[index].naturalWidth > 0) {
        return images[index];
      }
      for (let offset = 1; offset < 20; offset++) {
        const before = index - offset;
        const after = index + offset;
        if (before >= 0 && images[before] && images[before].complete && images[before].naturalWidth > 0) {
          return images[before];
        }
        if (after < TOTAL_FRAMES && images[after] && images[after].complete && images[after].naturalWidth > 0) {
          return images[after];
        }
      }
      return null;
    };

    const drawFrame = (index) => {
      const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, index));
      const img = findNearestLoaded(clamped);
      if (!img) return;
      if (clamped === drawnFrame && canvas.width === img._cw && canvas.height === img._ch) return;

      const cw = canvas.width;
      const ch = canvas.height;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(cw / iw, ch / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "medium";
      ctx.drawImage(img, dx, dy, dw, dh);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const gradW = 120 * dpr;
      const gradH = 50 * dpr;
      const gradient = ctx.createRadialGradient(
        cw,
        ch,
        0,
        cw,
        ch,
        Math.max(gradW, gradH)
      );
      gradient.addColorStop(0, "#0a0404");
      gradient.addColorStop(0.75, "#0a0404");
      gradient.addColorStop(1, "transparent");
      ctx.fillStyle = gradient;
      ctx.fillRect(cw - gradW, ch - gradH, gradW, gradH);

      drawnFrame = clamped;
      img._cw = cw;
      img._ch = ch;
    };

    const updateTarget = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      targetFrame = (TOTAL_FRAMES - 1) * Math.max(0, Math.min(1, scrollY / max));
    };

    const loadFrame = (index) => {
      if (images[index]) return;
      const img = new Image();
      img.decoding = "async";
      img.src = frameUrl(index);
      if (index === 0) {
        img.onload = () => drawFrame(0);
      }
      images[index] = img;
    };

    resize();
    for (let i = 0; i < 15; i++) loadFrame(i);

    setTimeout(() => {
      for (let i = 15; i < TOTAL_FRAMES; i += 3) loadFrame(i);
    }, 50);
    setTimeout(() => {
      for (let i = 0; i < TOTAL_FRAMES; i++) loadFrame(i);
    }, 150);

    updateTarget();

    rafId = requestAnimationFrame(function tick() {
      const diff = targetFrame - currentFrame;
      if (Math.abs(diff) > 0.001) {
        currentFrame += 0.28 * diff;
      } else {
        currentFrame = targetFrame;
      }
      drawFrame(Math.round(currentFrame));
      rafId = requestAnimationFrame(tick);
    });

    window.addEventListener("resize", resize);
    window.addEventListener("scroll", updateTarget, { passive: true });
  }

  /* ------------------------------------------------------------------ *
   * 3. Draggable lanyard ID card physics
   * ------------------------------------------------------------------ */
  function initLanyard() {
    const wrapper = $("#id-card-lanyard-wrapper");
    const card = $("#hanging-id-card");
    const strap = $("#lanyard-strap");
    if (!wrapper || !card) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let x = 0;
    let y = 0;
    let velocityX = 0;
    let velocityY = 0;
    let strapScale = 0;
    let rafId = null;

    const applyTransform = () => {
      const rotate = 0.16 * x;
      const rotateX = Math.min(22, Math.max(-22, -(0.07 * y)));
      const rotateY = Math.min(22, Math.max(-22, 0.07 * x));
      wrapper.style.transform = `translate3d(${x}px, ${y}px, 0px) rotate(${rotate}deg)`;
      card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      if (strap) strap.style.transform = `scaleY(${1 + strapScale})`;
    };

    const settle = (time) => {
      if (dragging) return;
      velocityX = (velocityX + -0.048 * x) * 0.915;
      velocityY = (velocityY + -0.048 * y) * 0.915;
      x += velocityX;
      y += velocityY;
      strapScale = Math.max(-0.1, 0.0035 * y);

      if (
        Math.abs(x) < 0.08 &&
        Math.abs(y) < 0.08 &&
        Math.abs(velocityX) < 0.08 &&
        Math.abs(velocityY) < 0.08
      ) {
        x = 0;
        y = 0;
        const sway = 4.5 * Math.sin(0.0016 * time);
        wrapper.style.transform = `translate3d(0px, 0px, 0px) rotate(${sway}deg)`;
        card.style.transform = "perspective(800px) rotateX(0deg) rotateY(0deg)";
        if (strap) strap.style.transform = "scaleY(1)";
        rafId = requestAnimationFrame(settle);
        return;
      }

      applyTransform();
      rafId = requestAnimationFrame(settle);
    };

    const pointerPos = (e) => {
      if (e.touches && e.touches.length) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
      return { x: e.clientX, y: e.clientY };
    };

    const onStart = (e) => {
      if (e.cancelable) e.preventDefault();
      dragging = true;
      if (rafId) cancelAnimationFrame(rafId);
      const pos = pointerPos(e);
      startX = pos.x - x;
      startY = pos.y - y;
      card.style.transition = "none";
      if (strap) strap.style.transition = "none";
      wrapper.style.transition = "none";
    };

    const onMove = (e) => {
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      const pos = pointerPos(e);
      let dx = (pos.x - startX) * 0.85;
      let dy = (pos.y - startY) * 0.85;
      const dist = Math.hypot(dx, dy);
      if (dist > 380) {
        const limit = (380 + (dist - 380) * 0.3) / dist;
        dx *= limit;
        dy *= limit;
      }
      velocityX = (dx - x) * 0.7;
      velocityY = (dy - y) * 0.7;
      x = dx;
      y = dy;
      strapScale = Math.max(-0.1, 0.0035 * y);
      applyTransform();
    };

    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      rafId = requestAnimationFrame(settle);
    };

    wrapper.addEventListener("mousedown", onStart);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
    wrapper.addEventListener("touchstart", onStart, { passive: false });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);

    rafId = requestAnimationFrame(settle);
  }

  /* ------------------------------------------------------------------ *
   * 4. Navigation: scrollspy, spotlight pill, mobile menu
   * ------------------------------------------------------------------ */
  function initNav() {
    const header = $(".site-header");
    const nav = $("#vengence-nav-links");
    const pill = $("#nav-spotlight-pill");
    const menuBtn = $(".mobile-menu-btn");
    if (!header || !nav || !pill) return;

    const links = $$("a", nav).filter((a) => a.getAttribute("href")?.startsWith("#"));
    let activeId = "services";
    let overlay = null;

    const movePill = (link) => {
      if (!link) {
        pill.style.opacity = "0";
        return;
      }
      pill.style.left = `${link.offsetLeft}px`;
      pill.style.width = `${link.offsetWidth}px`;
      pill.style.opacity = "1";
    };

    const getActiveLink = () =>
      links.find((a) => a.getAttribute("href") === `#${activeId}`) || null;

    const setActive = (id) => {
      activeId = id;
      links.forEach((a) => {
        a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
      });
      if (overlay) {
        $$("a", overlay).forEach((a) => {
          a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
        });
      }
      movePill(getActiveLink());
    };

    const updateActiveFromScroll = () => {
      const sections = $$("section[id]");
      let id = "services";
      sections.forEach((section) => {
        if (window.scrollY >= section.offsetTop - 150) {
          id = section.getAttribute("id");
        }
      });
      if (id !== activeId) setActive(id);
    };

    links.forEach((link) => {
      link.addEventListener("mouseenter", () => movePill(link));
    });
    nav.addEventListener("mouseleave", () => movePill(getActiveLink()));

    window.addEventListener("scroll", updateActiveFromScroll, { passive: true });
    window.addEventListener("resize", () => movePill(getActiveLink()));

    requestAnimationFrame(() => {
      updateActiveFromScroll();
      setActive(activeId);
    });

    /* Mobile menu */
    const closeMenu = () => {
      if (!overlay) return;
      overlay.remove();
      overlay = null;
      menuBtn?.classList.remove("open");
      menuBtn?.setAttribute("aria-expanded", "false");
    };

    const openMenu = () => {
      if (overlay) return;
      overlay = document.createElement("div");
      overlay.className = "mobile-menu-overlay";
      const dropdown = document.createElement("nav");
      dropdown.className = "mobile-menu-dropdown";
      links.forEach((link) => {
        const a = document.createElement("a");
        a.href = link.getAttribute("href");
        a.textContent = link.textContent.trim();
        if (a.getAttribute("href") === `#${activeId}`) a.classList.add("active");
        a.addEventListener("click", closeMenu);
        dropdown.appendChild(a);
      });
      dropdown.addEventListener("click", (e) => e.stopPropagation());
      overlay.appendChild(dropdown);
      overlay.addEventListener("click", closeMenu);
      document.body.appendChild(overlay);
      menuBtn?.classList.add("open");
      menuBtn?.setAttribute("aria-expanded", "true");
    };

    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", "false");
      menuBtn.addEventListener("click", () => {
        if (overlay) closeMenu();
        else openMenu();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* ------------------------------------------------------------------ *
   * 5. Radar glow that follows the cursor over cards
   * ------------------------------------------------------------------ */
  function initCardGlow() {
    const cards = $$(".project-card, .cert-card, .service-card, .pillar-card, .tool-card");
    cards.forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
        card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * 6. Contact modal
   * ------------------------------------------------------------------ */
  function initContactModal() {
    const modal = $("#contact-modal");
    if (!modal) return;
    const card = $(".modal-card", modal);
    const initialMarkup = card ? card.innerHTML : "";
    let closeTimer = null;

    const open = () => {
      clearTimeout(closeTimer);
      if (card && !$(".modal-form", card)) {
        card.innerHTML = initialMarkup;
        bindForm();
      }
      modal.classList.add("active");
      document.body.style.overflow = "hidden";
      setTimeout(() => {
        const firstInput = $(".modal-form input", modal);
        if (firstInput) firstInput.focus();
      }, 320);
    };

    const close = () => {
      modal.classList.remove("active");
      document.body.style.overflow = "";
      closeTimer = setTimeout(() => {
        if (card && !$(".modal-form", card)) {
          card.innerHTML = initialMarkup;
          bindForm();
        }
      }, 320);
    };

    const bindForm = () => {
      const form = $(".modal-form", modal);
      if (!form) return;
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const submitBtn = $('button[type="submit"]', form);
        const spans = submitBtn ? $$("span", submitBtn) : [];
        if (submitBtn) submitBtn.disabled = true;
        if (spans[0]) spans[0].textContent = "SENDING...";
        if (spans[1]) spans[1].textContent = "⏳";

        closeTimer = setTimeout(() => {
          try {
            const data = {
              name: form.elements["modal-contact-name"]?.value || "",
              email: form.elements["modal-contact-email"]?.value || "",
              phone: form.elements["modal-contact-phone"]?.value || "",
              subject: form.elements["modal-contact-subject"]?.value || "",
              message: form.elements["modal-contact-message"]?.value || "",
              sentAt: new Date().toISOString(),
            };
            const inbox = JSON.parse(localStorage.getItem("portfolio_demo_messages") || "[]");
            inbox.push(data);
            localStorage.setItem("portfolio_demo_messages", JSON.stringify(inbox));
          } catch (_) {
            /* demo only — ignore storage errors */
          }

          card.innerHTML = `
            <button class="modal-close" aria-label="Close contact modal" type="button">×</button>
            <div style="text-align:center;padding:30px 10px">
              <span style="font-size:48px;color:var(--accent-red);display:block">🚀</span>
              <h3 style="font-family:'Bebas Neue',sans-serif;font-size:28px;color:#fff;margin-top:10px">MESSAGE RECEIVED!</h3>
              <p style="font-size:13px;color:var(--text-muted);margin-top:6px">Thank you for reaching out — I'll get back to you soon.</p>
              <p style="font-size:11px;color:var(--text-dim);margin-top:10px">Demo mode: your message was saved locally in this browser.</p>
            </div>`;
          bindForm();
          closeTimer = setTimeout(close, 2600);
        }, 800);
      });
    };

    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
      if (e.target.closest(".modal-close")) close();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("active")) close();
    });

    $$("[data-open-contact], #explore-all-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        open();
      });
    });

    bindForm();
  }

  /* ------------------------------------------------------------------ *
   * 7. Gallery lightbox
   * ------------------------------------------------------------------ */
  function initGallery() {
    const cards = $$(".gallery-grid .project-card");
    if (!cards.length) return;

    const items = cards.map((card) => {
      const img = $("img", card);
      return {
        title: $(".project-name", card)?.textContent.trim() || "",
        category: $(".project-category", card)?.textContent.trim() || "",
        images: img ? [img.getAttribute("src")] : [],
      };
    });

    let current = 0;

    const overlay = document.createElement("div");
    overlay.id = "gallery-lightbox";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.style.cssText =
      "position:fixed;inset:0;width:100vw;height:100vh;background:rgba(0,0,0,0.93);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);z-index:99999;display:none;flex-direction:column;justify-content:center;align-items:center;padding:20px;box-sizing:border-box";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close photo preview");
    closeBtn.textContent = "✕";
    closeBtn.style.cssText =
      "position:absolute;top:24px;right:24px;background:#e6192e;color:#fff;border:none;width:44px;height:44px;border-radius:50%;font-size:22px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 0 20px rgba(230,25,46,0.6);z-index:100000";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.setAttribute("aria-label", "Previous photo");
    prevBtn.textContent = "◄";
    prevBtn.style.cssText =
      "position:absolute;left:20px;top:50%;transform:translateY(-50%);background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.3);color:#fff;width:48px;height:48px;border-radius:50%;font-size:20px;font-weight:800;cursor:pointer;z-index:100000;backdrop-filter:blur(8px)";

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.setAttribute("aria-label", "Next photo");
    nextBtn.textContent = "►";
    nextBtn.style.cssText = prevBtn.style.cssText
      .replace("left:20px", "right:20px");

    const content = document.createElement("div");
    content.style.cssText =
      "max-width:92vw;max-height:85vh;display:flex;flex-direction:column;align-items:center;position:relative;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.2);box-shadow:0 20px 50px rgba(0,0,0,0.9);background:#090405";

    const photo = document.createElement("img");
    photo.alt = "";
    photo.style.cssText =
      "max-width:100%;max-height:72vh;object-fit:contain;display:block";

    const caption = document.createElement("div");
    caption.style.cssText =
      "width:100%;padding:16px 24px;background:linear-gradient(to top,rgba(0,0,0,0.95),rgba(15,6,7,0.9));text-align:center;box-sizing:border-box";

    const titleEl = document.createElement("div");
    titleEl.style.cssText =
      "font-family:'Bebas Neue',sans-serif;font-size:24px;letter-spacing:1px;color:#fff";

    const categoryEl = document.createElement("div");
    categoryEl.style.cssText =
      "font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--accent-red);margin-top:4px";

    caption.append(titleEl, categoryEl);
    content.append(photo, caption);
    overlay.append(closeBtn, prevBtn, nextBtn, content);

    const total = () => items[current].images.length;

    const render = () => {
      const item = items[current];
      const images = item.images;
      const idx = 0;
      photo.src = images[idx] || "";
      photo.alt = item.title;
      titleEl.textContent = item.title;
      categoryEl.textContent = item.category;
      const multiple = images.length > 1;
      prevBtn.style.display = multiple ? "flex" : "none";
      nextBtn.style.display = multiple ? "flex" : "none";
    };

    const open = (index) => {
      current = index;
      render();
      overlay.style.display = "flex";
      document.body.style.overflow = "hidden";
    };

    const close = () => {
      overlay.style.display = "none";
      document.body.style.overflow = "";
    };

    const step = (dir) => {
      const count = total();
      if (count <= 1) return;
      current = (current + dir + items.length) % items.length;
      render();
    };

    cards.forEach((card, index) => {
      card.addEventListener("click", () => open(index));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open(index);
        }
      });
    });

    closeBtn.addEventListener("click", close);
    prevBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      step(-1);
    });
    nextBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      step(1);
    });
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    content.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("keydown", (e) => {
      if (overlay.style.display !== "flex") return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    });

    document.body.appendChild(overlay);
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  const boot = () => {
    initCursor();
    initHeroCanvas();
    initLanyard();
    initNav();
    initCardGlow();
    initContactModal();
    initGallery();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
