// ─────────────────────────────────────────
// WEDDING WEBSITE — script.js (redesigned)
// ─────────────────────────────────────────

// ── MOBILE VIDEO SWAP ────────────────────
// Must run before anything else so the video
// src is set before the browser starts buffering.
// media="" on <source> is ignored by Safari/iOS —
// we detect mobile here in JS instead.
(function swapVideoForMobile() {
  const video = document.getElementById('hero-video');
  if (!video) return;
  // Use screen width AND touch support to detect phones
  const isMobile = window.innerWidth <= 768 || 'ontouchstart' in window;
  if (isMobile) {
    // Wipe existing sources and set the mobile src directly
    video.innerHTML = '<source src="media/weddingShowcaseMobile.mp4" type="video/mp4" />';
    video.load(); // tell the browser to re-read the new source
  }
})();

// ── DOM REFERENCES ──────────────────────
const timelineItems = document.querySelectorAll('.timeline-item');
const trackFill     = document.getElementById('trackFill');
const storySection  = document.getElementById('story');
const heroVideo     = document.getElementById('hero-video');
const siteNav       = document.getElementById('site-nav');
const navProgress   = document.querySelector('.nav-progress');
const storyIntro    = document.querySelector('.story-intro');

// ── NAV SCROLL BEHAVIOR ──────────────────
function updateNav() {
  const scrollY = window.scrollY;

  // Guard — nav may not exist on pages like invite.html
  if (siteNav) {
    if (scrollY > 60) {
      siteNav.classList.add('scrolled');
    } else {
      siteNav.classList.remove('scrolled');
    }
  }

  // Progress bar — measures page scroll %
  const docHeight   = document.documentElement.scrollHeight - window.innerHeight;
  const scrollPct   = docHeight > 0 ? (scrollY / docHeight) * 100 : 0;
  if (navProgress) navProgress.style.width = scrollPct + '%';
}

// ── SMOOTH NAV LINK SCROLL ───────────────
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    const target = link.getAttribute('href');
    if (target && target.startsWith('#')) {
      e.preventDefault();
      const el = document.querySelector(target);
      if (el) {
        const navH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 56;
        const top  = el.getBoundingClientRect().top + window.scrollY - navH;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    }
  });
});

// ── SCROLL HANDLER ───────────────────────
function handleScroll() {
  const viewportHeight = window.innerHeight;

  updateNav();

  // --- Story intro in-view (breathing entrance) ---
  if (storyIntro) {
    const rect = storyIntro.getBoundingClientRect();
    if (rect.top < viewportHeight * 0.88) {
      storyIntro.classList.add('in-view');
    }
  }

  // --- Chapter visibility ---
  timelineItems.forEach(item => {
    const rect     = item.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const inView   = midpoint > viewportHeight * -0.1 && midpoint < viewportHeight * 1.3;
    item.classList.toggle('visible', inView);
  });

  // --- Timeline line fill — single continuous segment ---
  if (!storySection || !trackFill) return;

  const storyRect    = storySection.getBoundingClientRect();
  const storyTop     = storyRect.top + window.scrollY;
  const storyHeight  = storySection.offsetHeight;
  const scrolledPast = Math.max(0, -storyRect.top);

  // Find where the last dot sits as a % of the section height
  const lastDot = document.querySelector('.timeline-item--final .timeline-dot');
  const maxFill = lastDot
    ? (((lastDot.getBoundingClientRect().top + window.scrollY + lastDot.offsetHeight / 2) - storyTop) / storyHeight) * 100 + 2
    : 95;

  // How far the user has scrolled through the story section (0-100%)
  const scrollable = storyHeight - window.innerHeight;
  const rawFill    = scrollable > 0
    ? Math.min(maxFill, (scrolledPast / scrollable) * maxFill)
    : 0;

  trackFill.style.height = rawFill + '%';

  // trackFill2 is unused — keep at 0 to avoid visual artefacts
  const fill2El = document.getElementById('trackFill2');
  if (fill2El) fill2El.style.height = '0%';
}

// ── VIDEO FALLBACK ────────────────────────
function handleVideoError() {
  if (heroVideo) heroVideo.style.display = 'none';
}

// ── MUSIC PLAYER ─────────────────────────
(function initMusicPlayer() {
  const audio         = document.getElementById('bg-music');
  const toggleBtn     = document.getElementById('music-toggle');
  const volumeSlider  = document.getElementById('volume-slider');
  const musicIcon     = document.getElementById('music-icon');
  const musicControls = document.getElementById('music-controls');

  if (!audio) return;

  let isPlaying = false;
  let started   = false;
  let fadeTimer = null;

  audio.volume = 0; // start at 0, fade in after play starts

  // ── Fade in smoothly ──────────────────
  function fadeIn(targetVolume, duration) {
    if (fadeTimer) clearInterval(fadeTimer);
    audio.volume = 0;
    const steps    = 50;
    const stepTime = duration / steps;
    const stepSize = targetVolume / steps;
    let current    = 0;
    fadeTimer = setInterval(() => {
      current++;
      audio.volume = Math.min(targetVolume, parseFloat((current * stepSize).toFixed(4)));
      if (current >= steps) clearInterval(fadeTimer);
    }, stepTime);
  }

  // ── Core play function ─────────────────
  function startAudio() {
    if (started) return Promise.resolve();
    audio.preload = 'auto';
    return audio.play().then(() => {
      started   = true;
      isPlaying = true;
      if (toggleBtn) toggleBtn.textContent   = '⏸ Pause';
      if (musicIcon) musicIcon.style.opacity = '1';
      fadeIn(parseFloat(volumeSlider.value), 2200);
    }).catch(() => {
      // Autoplay blocked — gesture listeners will retry
    });
  }

  // ── Gesture unlock — multi-event, Android-safe ──────────────────
  // Android Chrome requires touchstart/pointerdown specifically.
  // We listen to all of these and clean up once music starts.
  const UNLOCK_EVENTS = ['touchstart', 'pointerdown', 'click', 'scroll', 'keydown'];

  function onFirstGesture() {
    startAudio().then(() => {
      UNLOCK_EVENTS.forEach(evt =>
        window.removeEventListener(evt, onFirstGesture)
      );
    }).catch(() => {
      // Still blocked — keep listeners alive for next gesture
    });
  }

  UNLOCK_EVENTS.forEach(evt =>
    window.addEventListener(evt, onFirstGesture, { passive: true })
  );

  // ── Attempt immediate autoplay ─────────
  // Works on desktop and some mobile browsers without a gesture
  startAudio();

  // ── Visibility change — resume if tab regains focus ──
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && started && !isPlaying) {
      audio.play().then(() => { isPlaying = true; }).catch(() => {});
    }
  });

  // ── Toggle play / pause ────────────────
  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!started) {
        // First interaction — start and mark started
        startAudio();
        return;
      }
      if (isPlaying) {
        audio.pause();
        isPlaying = false;
        toggleBtn.textContent   = '▶ Play';
        musicIcon.style.opacity = '0.45';
      } else {
        audio.play().then(() => {
          isPlaying = true;
          toggleBtn.textContent   = '⏸ Pause';
          musicIcon.style.opacity = '1';
        }).catch(() => {});
      }
    });
  }

  // ── Volume slider ──────────────────────
  if (volumeSlider) {
    volumeSlider.addEventListener('input', () => {
      if (fadeTimer) clearInterval(fadeTimer); // stop any active fade
      audio.volume = parseFloat(volumeSlider.value);
    });
  }

  // ── Music icon tap — toggle controls panel ──
  if (musicIcon) {
    musicIcon.addEventListener('click', (e) => {
      e.stopPropagation();
      const isVisible = musicControls.style.display === 'flex';
      musicControls.style.display = isVisible ? 'none' : 'flex';
    });
  }
})();

// ── RSVP ─────────────────────────────────
(function initRSVP() {
  const trigger    = document.getElementById('rsvp-trigger');
  const formArea   = document.getElementById('rsvp-form-area');
  const rsvpForm   = document.getElementById('rsvp-fields');
  const successEl  = document.getElementById('rsvp-success');
  const successMsg = document.getElementById('rsvp-success-text');
  const editBtn    = document.getElementById('rsvp-edit-btn');
  const nameInput  = document.getElementById('rsvp-name');
  const sealingBox = document.getElementById('rsvp-sealing');
  const partyBox   = document.getElementById('rsvp-party');
  const messageBox = document.getElementById('rsvp-message-only');

  if (!trigger || !formArea || !rsvpForm) return;

  function openForm() {
    formArea.classList.add('open');
    formArea.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');
    setTimeout(() => {
      formArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
  }

  function closeForm() {
    formArea.classList.remove('open');
    formArea.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.addEventListener('click', () => {
    formArea.classList.contains('open') ? closeForm() : openForm();
  });

  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      trigger.click();
    }
  });

  function getSuccessMessage() {
    const hasSealing = sealingBox?.checked  || false;
    const hasParty   = partyBox?.checked    || false;
    const hasMessage = messageBox?.checked  || false;

    if (hasParty) {
      return "Your RSVP has been saved. Details of the party will be emailed to you soon!";
    }
    if (hasSealing && !hasParty) {
      return "Your RSVP has been saved! The timing of the sealing will be sent to you soon!";
    }
    if (hasMessage && !hasSealing && !hasParty) {
      return "We are grateful for your thoughts and feelings. We are happy to include you in our celebration, even if you aren't able to be present. Much love!";
    }
    return "Your RSVP has been saved. We can't wait to celebrate with you!";
  }

  rsvpForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!nameInput.value.trim()) {
      nameInput.focus();
      nameInput.style.borderColor = 'rgba(201,100,100,0.7)';
      setTimeout(() => nameInput.style.borderColor = '', 1500);
      return;
    }

    const submitBtn = document.getElementById('rsvp-submit-btn');
    submitBtn.textContent = 'Sending…';
    submitBtn.disabled = true;

    try {
      await fetch(rsvpForm.action, {
        method: 'POST',
        body: new FormData(rsvpForm),
      }).catch(() => {});

      if (successMsg) successMsg.textContent = getSuccessMessage();
      rsvpForm.style.display  = 'none';
      successEl.style.display = 'flex';

    } catch (err) {
      submitBtn.textContent = 'Save my RSVP';
      submitBtn.disabled = false;
      alert('Could not submit. Please check your connection and try again.');
    }
  });

  editBtn.addEventListener('click', () => {
    rsvpForm.style.display  = '';
    successEl.style.display = 'none';
    const submitBtn = document.getElementById('rsvp-submit-btn');
    if (submitBtn) {
      submitBtn.textContent = 'Save my RSVP';
      submitBtn.disabled = false;
    }
    nameInput.focus();
  });
})();

// ── EVENT LISTENERS ───────────────────────
window.addEventListener('scroll', handleScroll, { passive: true });
if (heroVideo) heroVideo.addEventListener('error', handleVideoError);

// ── INIT ──────────────────────────────────
handleScroll();