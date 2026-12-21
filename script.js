document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  // localStorage throws in some private modes / when cookies are blocked, so every read and write goes through these
  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { /* not a big deal */ }
    },
  };

  // Theme
  const themeToggle = document.getElementById('theme-toggle');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const themeColors = { light: '#f5f6f8', dark: '#0a0a0a' };

  const applyTheme = (theme) => {
    root.setAttribute('data-theme', theme);
    themeToggle?.setAttribute('aria-pressed', String(theme === 'dark'));
    themeMeta?.setAttribute('content', themeColors[theme]);
  };

  applyTheme(root.getAttribute('data-theme') || (darkQuery.matches ? 'dark' : 'light'));

  themeToggle?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    store.set('theme', next);
  });

  // follow the OS setting, but only if the visitor never picked one themselves
  darkQuery.addEventListener?.('change', (e) => {
    if (!store.get('theme')) applyTheme(e.matches ? 'dark' : 'light');
  });

  // Toast
  const toast = document.getElementById('toast');
  let toastTimer;
  const showToast = (message, type = 'success') => {
    if (!toast) return;
    toast.className = `toast ${type}`;

    // built with textContent, never innerHTML
    const icon = document.createElement('i');
    icon.className = `fas ${type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'}`;
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = message;
    toast.replaceChildren(icon, text);

    requestAnimationFrame(() => toast.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3800);
  };

  // Typing roles
  const typingEl = document.querySelector('.typing');
  if (typingEl) {
    let roles = [];
    try { roles = JSON.parse(typingEl.dataset.roles || '[]'); } catch { roles = []; }

    if (prefersReducedMotion || roles.length === 0) {
      typingEl.textContent = roles[0] || typingEl.textContent;
    } else {
      let roleIndex = 0;
      let charIndex = 0;
      let deleting = false;
      const tick = () => {
        const word = roles[roleIndex];
        charIndex += deleting ? -1 : 1;
        typingEl.textContent = word.slice(0, charIndex);
        let delay = deleting ? 45 : 90;
        if (!deleting && charIndex === word.length) {
          deleting = true;
          delay = 1600;
        } else if (deleting && charIndex === 0) {
          deleting = false;
          roleIndex = (roleIndex + 1) % roles.length;
          delay = 350;
        }
        setTimeout(tick, delay);
      };
      typingEl.textContent = '';
      setTimeout(tick, 600);
    }
  }

  // Mobile menu
  const hamburger = document.getElementById('hamburger');
  const navList = document.getElementById('nav-ul');
  const mobileNav = window.matchMedia('(max-width: 1120px)');

  const isMenuOpen = () => navList?.classList.contains('open');
  const setMenu = (open) => {
    if (!navList || !hamburger) return;
    navList.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  hamburger?.addEventListener('click', () => setMenu(!isMenuOpen()));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isMenuOpen()) {
      setMenu(false);
      hamburger?.focus();
    }
  });

  // tap outside closes it. The icon used to get swapped out on click, which made
  // this handler think the tap was "outside" and shut the menu right after opening.
  document.addEventListener('click', (e) => {
    if (!isMenuOpen()) return;
    if (e.target.closest('#nav-ul') || e.target.closest('#hamburger')) return;
    setMenu(false);
  });

  // if the window grows past the mobile breakpoint, reset the menu
  mobileNav.addEventListener?.('change', (e) => { if (!e.matches) setMenu(false); });

  // Navbar, progress, back-to-top, scrollspy
  const navbar = document.querySelector('.navbar');
  const progress = document.querySelector('.scroll-progress');
  const backToTop = document.getElementById('back-to-top');
  const timelines = document.querySelectorAll('.timeline');
  const navAnchors = [...document.querySelectorAll('#nav-ul a')];
  const indicator = document.querySelector('.nav-indicator');

  // sections that have a link in the nav, in page order
  const spySections = navAnchors
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  const moveIndicator = (link) => {
    if (!indicator) return;
    if (!link || mobileNav.matches) {
      indicator.style.opacity = '0';
      return;
    }
    // offsetLeft is relative to the list's padding box, which is what the indicator uses
    indicator.style.width = `${link.offsetWidth}px`;
    indicator.style.transform = `translateX(${link.offsetLeft}px)`;
    indicator.style.opacity = '1';
  };

  let activeId = null;
  const setActive = (id) => {
    if (id === activeId) return;
    activeId = id;
    let activeLink = null;
    navAnchors.forEach((a) => {
      const isActive = id !== null && a.getAttribute('href') === `#${id}`;
      a.classList.toggle('active', isActive);
      if (isActive) {
        a.setAttribute('aria-current', 'true');
        activeLink = a;
      } else {
        a.removeAttribute('aria-current');
      }
    });
    moveIndicator(activeLink);
  };

  const updateActiveSection = () => {
    const readingLine = window.innerHeight * 0.4;
    let current = null;
    spySections.forEach((section) => {
      if (section.getBoundingClientRect().top <= readingLine) current = section;
    });
    // the last sections are short, so at the very bottom just highlight the last link
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom && spySections.length) current = spySections[spySections.length - 1];
    setActive(current ? current.id : null);
  };

  const update = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    navbar?.classList.toggle('scrolled', y > 20);
    if (progress) progress.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
    backToTop?.classList.toggle('show', y > 600);

    timelines.forEach((tl) => {
      const fill = tl.querySelector('.timeline-fill');
      if (!fill) return;
      const rect = tl.getBoundingClientRect();
      const filled = Math.min(Math.max(window.innerHeight * 0.7 - rect.top, 0), Math.max(rect.height - 16, 0));
      fill.style.height = `${filled}px`;
    });

    updateActiveSection();
  };

  // one update per frame, no matter how many scroll events fire
  let ticking = false;
  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      update();
      ticking = false;
    });
  };

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', () => {
    activeId = undefined; // force the indicator to re-measure
    requestUpdate();
  });
  // web fonts change the link widths, so measure again once they're in
  document.fonts?.ready.then(() => {
    activeId = undefined;
    requestUpdate();
  });
  update();

  navAnchors.forEach((a) => a.addEventListener('click', () => setMenu(false)));

  backToTop?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });

  //Reveal on scroll
  // Once an element has faded in we drop the reveal classes, otherwise their
  // transition (and delay) keeps fighting the card hover effects.
  const finishReveal = (el) => {
    el.classList.remove('reveal', 'visible');
    el.style.removeProperty('--d');
  };

  const showEl = (el) => {
    el.classList.add('visible');
    el.addEventListener('transitionend', (e) => {
      if (e.target === el && e.propertyName === 'opacity') finishReveal(el);
    });
    setTimeout(() => finishReveal(el), 1800); // backup in case transitionend never fires
  };

  if (prefersReducedMotion) {
    document.querySelectorAll('.reveal').forEach(finishReveal);
  } else {
    document.querySelectorAll('[data-stagger]').forEach((group) => {
      [...group.children].forEach((child, i) => {
        child.classList.add('reveal');
        child.style.setProperty('--d', `${Math.min(i * 0.05, 0.5)}s`);
      });
    });

    const revealObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        showEl(entry.target);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));
  }

  // Image fallbacks
  document.querySelectorAll('[data-fallback] img').forEach((img) => {
    const markMissing = () => img.closest('[data-fallback]').classList.add('no-img');
    if (img.complete && img.naturalWidth === 0) markMissing();
    img.addEventListener('error', markMissing);
  });

  // Generic filter (skills + projects)
  const setupFilter = ({ chipsSel, itemsSel, matches, emptySel }) => {
    const chips = document.querySelectorAll(`${chipsSel} .chip`);
    const items = [...document.querySelectorAll(itemsSel)];
    const empty = emptySel ? document.querySelector(emptySel) : null;

    chips.forEach((chip) => {
      const filter = chip.dataset.filter;
      const count = filter === 'all' ? items.length : items.filter((it) => matches(it, filter)).length;
      const countEl = document.createElement('span');
      countEl.className = 'count';
      countEl.textContent = count;
      chip.appendChild(countEl);

      chip.addEventListener('click', () => {
        chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        let shown = 0;
        items.forEach((it) => {
          const show = filter === 'all' || matches(it, filter);
          it.classList.toggle('is-hidden', !show);
          it.classList.remove('pop-in');
          if (show) {
            shown++;
            // skip the scroll reveal for cards the person just filtered in
            finishReveal(it);
            void it.offsetWidth; // restart the animation
            it.classList.add('pop-in');
          }
        });
        if (empty) empty.style.display = shown ? 'none' : 'block';
        requestUpdate(); // page height changed
      });
    });
  };

  setupFilter({
    chipsSel: '#skill-filters',
    itemsSel: '.skill-card',
    matches: (el, f) => el.dataset.cat === f,
  });

  setupFilter({
    chipsSel: '#project-filters',
    itemsSel: '.project-card',
    matches: (el, f) => [...el.querySelectorAll('.project-tech span')].some((s) => s.textContent.trim() === f),
    emptySel: '.empty-state',
  });

  // Floating photo stage (About section)
  const stage = document.querySelector('.profile-frame');
  const chips = stage ? [...stage.querySelectorAll('.float-chip')] : [];
  const pop = document.getElementById('chip-pop');

  if (stage && chips.length && pop) {
    const popTitle = pop.querySelector('.pop-title');
    const popText = pop.querySelector('.pop-text');
    const popBtn = pop.querySelector('.pop-btn');
    const projectCards = [...document.querySelectorAll('.project-card')];
    const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
    const goTo = (id) => {
      document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    };

    // how many project cards list this tech
    const projectsUsing = (tech) => projectCards.filter((card) =>
      [...card.querySelectorAll('.project-tech span')].some((s) => s.textContent.trim() === tech)
    ).length;

    // bubble that opens when a chip is tapped
    let openChip = null;
    let popAction = null;

    const closePop = () => {
      pop.classList.remove('open');
      if (openChip) {
        openChip.classList.remove('is-active');
        openChip.setAttribute('aria-expanded', 'false');
      }
      openChip = null;
    };

    const placePop = (chip) => {
      const frame = stage.getBoundingClientRect();
      const c = chip.getBoundingClientRect();
      const w = pop.offsetWidth;
      const h = pop.offsetHeight;
      // centre it under the chip but keep it inside the screen
      const left = clamp(c.left + c.width / 2 - w / 2, 8, window.innerWidth - w - 8);
      let top = c.bottom + 10;
      if (top + h > window.innerHeight - 8 && c.top - h - 10 > 8) top = c.top - h - 10; // flip above
      pop.style.left = `${left - frame.left}px`;
      pop.style.top = `${top - frame.top}px`;
    };

    const openPop = (chip) => {
      if (openChip === chip) { closePop(); return; }
      closePop();

      if (chip.dataset.tech) {
        const tech = chip.dataset.tech;
        const count = projectsUsing(tech);
        popTitle.textContent = chip.dataset.label || tech;
        if (count > 0) {
          popText.textContent = `Used in ${count} of ${projectCards.length} projects.`;
          popBtn.textContent = 'View projects';
          popAction = () => {
            // use the project filter if there is one for this tech
            const filterChip = [...document.querySelectorAll('#project-filters .chip')].find((c) => c.dataset.filter === tech);
            filterChip?.click();
            goTo('projects');
          };
        } else {
          popText.textContent = 'Part of my toolkit. Have a look at the skills section.';
          popBtn.textContent = 'See skills';
          popAction = () => goTo('skills');
        }
      } else {
        popTitle.textContent = chip.dataset.label;
        popText.textContent = chip.dataset.text;
        popBtn.textContent = 'Contact me';
        popAction = () => goTo('contact');
      }

      openChip = chip;
      chip.classList.add('is-active');
      chip.setAttribute('aria-expanded', 'true');
      pop.classList.add('open');
      placePop(chip);

      // little ring pulse on the chip
      chip.classList.remove('pulse');
      void chip.offsetWidth;
      chip.classList.add('pulse');
    };

    popBtn.addEventListener('click', () => {
      const action = popAction;
      closePop();
      action?.();
    });

    document.addEventListener('pointerdown', (e) => {
      if (openChip && !e.target.closest('.float-chip') && !e.target.closest('#chip-pop')) closePop();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && openChip) {
        const chip = openChip;
        closePop();
        chip.focus();
      }
    });
    window.addEventListener('resize', closePop);

    // tilt / parallax (mouse hover, or a finger dragging over the photo)
    let tiltFrame = 0;
    const setTilt = (x, y) => {
      stage.style.setProperty('--px', x.toFixed(3));
      stage.style.setProperty('--py', y.toFixed(3));
    };
    const resetTilt = () => {
      cancelAnimationFrame(tiltFrame);
      stage.classList.remove('is-tilting');
      setTilt(0, 0);
    };

    if (!prefersReducedMotion) {
      stage.addEventListener('pointermove', (e) => {
        const r = stage.getBoundingClientRect();
        const x = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1.2, 1.2);
        const y = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1.2, 1.2);
        cancelAnimationFrame(tiltFrame);
        tiltFrame = requestAnimationFrame(() => {
          stage.classList.add('is-tilting');
          setTilt(x, y);
        });
      });
      stage.addEventListener('pointerleave', resetTilt);
      stage.addEventListener('pointercancel', resetTilt);
      stage.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') resetTilt(); });
    }

    // drag the chips around, they spring back when let go
    let lastDragEnd = 0;
    chips.forEach((chip) => {
      let startX = 0;
      let startY = 0;
      let down = false;
      let moved = false;

      chip.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        down = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        chip.setPointerCapture(e.pointerId);
      });

      chip.addEventListener('pointermove', (e) => {
        if (!down) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (!moved) {
          if (Math.hypot(dx, dy) < 6) return; // still just a tap
          moved = true;
          closePop();
          chip.classList.add('is-dragging');
        }
        chip.style.setProperty('--dx', `${clamp(dx, -260, 260)}px`);
        chip.style.setProperty('--dy', `${clamp(dy, -260, 260)}px`);
      });

      const release = () => {
        if (!down) return;
        down = false;
        if (moved) lastDragEnd = Date.now();
        chip.classList.remove('is-dragging');
        chip.style.removeProperty('--dx');
        chip.style.removeProperty('--dy');
      };
      chip.addEventListener('pointerup', release);
      chip.addEventListener('pointercancel', release);

      // click covers mouse, touch and keyboard (Enter / Space) taps
      chip.addEventListener('click', () => {
        if (Date.now() - lastDragEnd < 350) return; // that "click" was just the end of a drag
        openPop(chip);
      });
    });

    // tap the photo: chips scatter and fly back, photo does a little bounce
    stage.addEventListener('click', (e) => {
      if (e.target.closest('.float-chip') || e.target.closest('#chip-pop')) return;
      closePop();

      stage.classList.remove('boing');
      void stage.offsetWidth;
      stage.classList.add('boing');
      setTimeout(() => stage.classList.remove('boing'), 600);

      if (prefersReducedMotion) return;
      const f = stage.getBoundingClientRect();
      const cx = f.left + f.width / 2;
      const cy = f.top + f.height / 2;
      chips.forEach((chip) => {
        const r = chip.getBoundingClientRect();
        const vx = r.left + r.width / 2 - cx;
        const vy = r.top + r.height / 2 - cy;
        const len = Math.hypot(vx, vy) || 1;
        const push = 40 + Math.random() * 30;
        chip.classList.add('is-flung');
        chip.style.setProperty('--dx', `${(vx / len) * push}px`);
        chip.style.setProperty('--dy', `${(vy / len) * push}px`);
      });
      setTimeout(() => {
        chips.forEach((chip) => {
          chip.classList.remove('is-flung');
          chip.style.removeProperty('--dx');
          chip.style.removeProperty('--dy');
        });
      }, 240);
    });
  }

  // Tilt effects (mouse only)
  if (finePointer && !prefersReducedMotion) {
    const addTilt = (el, strength) => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateX(${-y * strength}deg) rotateY(${x * strength}deg) translateY(-4px)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    };
    document.querySelectorAll('.project-card').forEach((el) => addTilt(el, 6));
    const codeWindow = document.querySelector('.code-window');
    if (codeWindow) addTilt(codeWindow, 8);
  }

  // Copy to clipboard
  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    // older browsers / plain http
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    helper.remove();
    if (!ok) throw new Error('copy failed');
  };

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const icon = btn.querySelector('i');
    let resetTimer;
    btn.addEventListener('click', async () => {
      try {
        await copyText(btn.dataset.copy);
        showToast('Copied to clipboard');
        if (icon) icon.className = 'fas fa-check';
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => { if (icon) icon.className = 'far fa-copy'; }, 1500);
      } catch {
        showToast('Could not copy. Please copy it manually.', 'error');
      }
    });
  });

  // Contact form
  const form = document.getElementById('contact-form');
  if (form) {
    const message = form.querySelector('textarea[name="message"]');
    const counter = form.querySelector('.char-count');
    const submitBtn = form.querySelector('button[type="submit"]');
    const btnLabel = submitBtn.querySelector('.btn-label');
    const honeypot = form.querySelector('input[name="_gotcha"]');
    const COOLDOWN_MS = 30000;
    let lastSent = 0;

    const updateCount = () => { if (counter) counter.textContent = `${message.value.length}/1000`; };
    message.addEventListener('input', updateCount);
    updateCount();

    const validateField = (input) => {
      const value = input.value.trim();
      let valid = input.checkValidity();
      // checkValidity lets whitespace-only text through, so check the trimmed value too
      if (input.required && !value) valid = false;
      if (input.name === 'message' && value.length < 10) valid = false;
      input.closest('.field')?.classList.toggle('invalid', !valid);
      input.setAttribute('aria-invalid', String(!valid));
      return valid;
    };

    const checkable = [...form.querySelectorAll('input[name]:not([name="_gotcha"]), textarea')];
    checkable.forEach((input) => {
      input.addEventListener('blur', () => validateField(input));
      input.addEventListener('input', () => {
        if (input.closest('.field')?.classList.contains('invalid')) validateField(input);
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const allValid = checkable.map(validateField).every(Boolean);
      if (!allValid) {
        form.querySelector('.field.invalid input, .field.invalid textarea')?.focus();
        return;
      }

      // a bot filled the hidden field: pretend it worked and send nothing
      if (honeypot && honeypot.value) {
        form.reset();
        updateCount();
        showToast("Thank you! Your message has been sent.");
        return;
      }

      if (Date.now() - lastSent < COOLDOWN_MS) {
        showToast('Message already sent. Please wait a bit before sending another.', 'error');
        return;
      }

      const data = new FormData(form);
      checkable.forEach((input) => data.set(input.name, input.value.trim()));

      submitBtn.disabled = true;
      submitBtn.classList.add('loading');
      btnLabel.textContent = 'Sending…';

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      try {
        const response = await fetch('https://formspree.io/f/xrpzokla', {
          method: 'POST',
          body: data,
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Request failed');
        lastSent = Date.now();
        form.reset();
        checkable.forEach((input) => {
          input.closest('.field')?.classList.remove('invalid');
          input.removeAttribute('aria-invalid');
        });
        updateCount();
        showToast("Thank you! Your message has been sent.");
      } catch {
        showToast('Something went wrong. Please try again or email me directly.', 'error');
      } finally {
        clearTimeout(timeout);
        submitBtn.disabled = false;
        submitBtn.classList.remove('loading');
        btnLabel.textContent = 'Send Message';
      }
    });
  }

  // Footer year
  const yearSpan = document.getElementById('current-year');
  if (yearSpan) yearSpan.textContent = new Date().getFullYear();
});
