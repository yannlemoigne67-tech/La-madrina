const updatedEl = document.getElementById("lastUpdated");
if (updatedEl) {
  updatedEl.textContent = new Date().toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

// Thème clair par défaut + option thème sombre
const htmlEl = document.documentElement;
const themeToggle = document.getElementById("themeToggle");
let savedTheme = "light";
try { savedTheme = localStorage.getItem("madrina_theme") || "light"; } catch {}
htmlEl.setAttribute("data-theme", savedTheme);

themeToggle?.addEventListener("click", () => {
  const next = htmlEl.getAttribute("data-theme") === "dark" ? "light" : "dark";
  htmlEl.setAttribute("data-theme", next);
  try { localStorage.setItem("madrina_theme", next); } catch {}
});

// Menu mobile
const siteHeader = document.getElementById("siteHeader");
const burgerBtn = document.getElementById("burgerBtn");
const mobileNav = document.getElementById("mobileNav");
burgerBtn?.addEventListener("click", () => {
  const open = mobileNav.classList.toggle("is-open");
  burgerBtn.setAttribute("aria-expanded", String(open));
});
mobileNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileNav.classList.remove("is-open");
    burgerBtn?.setAttribute("aria-expanded", "false");
  });
});

// Impression carte
document.getElementById("printMenuBtn")?.addEventListener("click", () => {
  window.print();
});

// Mentions légales (fenêtre ouverte depuis le formulaire et le pied de page)
const legalDialog = document.getElementById("legalDialog");
document.querySelectorAll("[data-open-legal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (legalDialog && typeof legalDialog.showModal === "function") legalDialog.showModal();
  });
});
document.getElementById("closeLegal")?.addEventListener("click", () => legalDialog?.close());
legalDialog?.addEventListener("click", (e) => {
  if (e.target === legalDialog) legalDialog.close();
});

// Boutons copier
document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const target = document.querySelector(btn.getAttribute("data-copy"));
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent.trim());
      const prev = btn.textContent;
      btn.textContent = "Copié";
      setTimeout(() => (btn.textContent = prev), 1400);
    } catch {
      btn.textContent = "Copie impossible";
    }
  });
});

// Formulaire de réservation
// ⚠ À BRANCHER : pour l'instant la demande n'est envoyée nulle part (simulation).
// Relier à un service (Formspree, e-mail, WhatsApp…) avant la mise en ligne.
const bookingForm = document.getElementById("bookingForm");
const submitBtn = document.getElementById("submitBtn");
const formError = document.getElementById("formError");
const formSuccess = document.getElementById("formSuccess");

bookingForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  formError.textContent = "";
  formSuccess.textContent = "";

  const name = document.getElementById("clientName").value.trim();
  const contact = document.getElementById("clientContact").value.trim();
  const accepted = document.getElementById("acceptLegal").checked;

  if (name.length < 2) {
    formError.textContent = "Veuillez saisir votre nom (au moins 2 caractères).";
    return;
  }
  if (contact.length < 5) {
    formError.textContent = "Veuillez saisir un téléphone ou une adresse e-mail valide.";
    return;
  }
  if (!accepted) {
    formError.textContent = "Veuillez accepter la politique de confidentialité.";
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Envoi en cours…";
  }

  setTimeout(() => {
    formSuccess.textContent = `Demande préparée pour ${name} (${contact}).`;
    bookingForm.reset();
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Envoyer la demande";
    }
  }, 500);
});

// ───────── Animation canvas au scroll ─────────
const progressBar = document.getElementById("progressBar");
const backToTop = document.getElementById("backToTop");
const stageWrapper = document.getElementById("scroll-experience");
const canvas = document.getElementById("dishCanvas");
const ctx = canvas?.getContext("2d", { alpha: false });

const stageTag = document.getElementById("stageTag");
const stageTitle = document.getElementById("stageTitle");
const stageDesc = document.getElementById("stageDesc");
const sideTag = document.getElementById("sideTag");
const sideTitle = document.getElementById("sideTitle");
const sideDesc = document.getElementById("sideDesc");
const stepProgress = document.getElementById("stepProgress");
const stepCount = document.getElementById("stepCount");
const segFills = Array.from(document.querySelectorAll("#stepProgress .segs i"));
const scrollHints = Array.from(document.querySelectorAll(".scroll-hint"));

const steps = [
  { tag: "01 · Salle & Ambiance", title: "La Madrina", desc: "Table italienne chaleureuse à Nouasseur · 12h00 – 23h30." },
  { tag: "02 · Pizzas", title: "Pizzas de la carte", desc: "Margherita, 4 Fromaggi, Tartufo ou Burrata, préparées à la commande." },
  { tag: "03 · Entrées", title: "Antipasti & Salades", desc: "Salades composées et entrées italiennes, pour bien commencer le repas." }
];

// Image 0 = hero-salle.jpg (si présente), puis les images conservées à la racine.
// Images supprimées : 288 à 322 et 359 à 396  →  il reste 1–287 et 323–358.
// Si tu supprimes d'autres images, modifie seulement cette liste.
const FRAME_RANGES = [[1, 287], [323, 358]];
const FRAME_NUMBERS = [];
FRAME_RANGES.forEach(([from, to]) => { for (let f = from; f <= to; f++) FRAME_NUMBERS.push(f); });
const SCROLL_FRAMES_COUNT = FRAME_NUMBERS.length;
const TOTAL_ITEMS = SCROLL_FRAMES_COUNT + 1;

// Fin de chaque étape, exprimée en numéro d'image : salle jusqu'à 66, pizzas jusqu'à 287, puis salade
const STEP_END_FRAMES = [66, 287];
const itemEnd = (f) => FRAME_NUMBERS.filter((x) => x <= f).length; // position (1 = première image) de la dernière image <= f
const STEP_BOUNDS = [0, ...STEP_END_FRAMES.map(itemEnd), SCROLL_FRAMES_COUNT];

const images = new Array(TOTAL_ITEMS).fill(null);
const loadedFlags = new Array(TOTAL_ITEMS).fill(false);
let targetItemIndex = 0;
let lastDrawnItemIndex = -1;
let rafId = null;
let lastScrollY = 0;

function getItemSrc(itemIndex) {
  if (itemIndex === 0) return "hero-salle.jpg";
  const num = String(FRAME_NUMBERS[itemIndex - 1]).padStart(4, "0");
  return `frame_${num}.webp`;
}

function loadItem(itemIndex, highPriority = false) {
  if (itemIndex < 0 || itemIndex >= TOTAL_ITEMS || images[itemIndex]) return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    if (highPriority && "fetchPriority" in img) img.fetchPriority = "high";
    img.onload = async () => {
      if (typeof img.decode === "function") {
        try { await img.decode(); } catch {}
      }
      loadedFlags[itemIndex] = true;
      if (itemIndex === targetItemIndex || lastDrawnItemIndex === -1) {
        drawItem(targetItemIndex);
      }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = getItemSrc(itemIndex);
    images[itemIndex] = img;
  });
}

async function preloadGradually() {
  await loadItem(0, true);
  drawItem(0);

  const BATCH_SIZE = 16;
  for (let start = 1; start < TOTAL_ITEMS; start += BATCH_SIZE) {
    const batch = [];
    for (let i = start; i < Math.min(start + BATCH_SIZE, TOTAL_ITEMS); i++) {
      batch.push(loadItem(i, false));
    }
    await Promise.all(batch);
    await new Promise((r) => setTimeout(r, 25));
  }
}

function isReady(i) {
  return i >= 0 && i < TOTAL_ITEMS && loadedFlags[i] && images[i]?.complete && images[i]?.naturalWidth > 0;
}

function resolveItemToDraw(desiredIndex) {
  if (isReady(desiredIndex)) return desiredIndex;
  for (let offset = 1; offset <= 15; offset++) {
    if (isReady(desiredIndex - offset)) return desiredIndex - offset;
    if (isReady(desiredIndex + offset)) return desiredIndex + offset;
  }
  return lastDrawnItemIndex;
}

function drawItem(desiredIndex) {
  if (!ctx || !canvas) return;
  const indexToDraw = resolveItemToDraw(desiredIndex);
  if (indexToDraw < 0) return;

  const img = images[indexToDraw];
  if (img && img.complete && img.naturalWidth > 0) {
    if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      lastDrawnItemIndex = -1;
    }
    if (indexToDraw !== lastDrawnItemIndex) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      lastDrawnItemIndex = indexToDraw;
    }
  }
}

function setStepTexts(step) {
  [stageTag, sideTag].forEach((el) => { if (el && el.textContent !== step.tag) el.textContent = step.tag; });
  [stageTitle, sideTitle].forEach((el) => { if (el && el.textContent !== step.title) el.textContent = step.title; });
  [stageDesc, sideDesc].forEach((el) => { if (el && el.textContent !== step.desc) el.textContent = step.desc; });
}

function updateScrollUI() {
  rafId = null;
  const y = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pageProgress = docHeight > 0 ? Math.min(Math.max(y / docHeight, 0), 1) : 0;

  if (progressBar) progressBar.style.width = `${pageProgress * 100}%`;
  if (backToTop) backToTop.classList.toggle("is-visible", y > 400);
  scrollHints.forEach((h) => h.classList.toggle("is-hidden", y > 40));

  // Mobile : l'en-tête se masque en descendant (ne cache pas le plat) et revient en remontant
  if (siteHeader) {
    const menuOpen = mobileNav?.classList.contains("is-open");
    if (window.innerWidth <= 860 && !menuOpen && y > 80 && y > lastScrollY + 4) {
      siteHeader.classList.add("is-hidden");
    } else if (y < lastScrollY - 4 || y <= 80) {
      siteHeader.classList.remove("is-hidden");
    }
  }
  lastScrollY = y;

  if (stageWrapper) {
    const rect = stageWrapper.getBoundingClientRect();
    const scrollable = stageWrapper.offsetHeight - window.innerHeight;
    const raw = scrollable > 0 ? (-rect.top) / scrollable : 0;
    const stageProgress = Math.min(Math.max(raw, 0), 1);

    let itemIdx = 0;
    if (stageProgress > 0.015) {
      const remapped = (stageProgress - 0.015) / 0.985;
      itemIdx = 1 + Math.min(
        SCROLL_FRAMES_COUNT - 1,
        Math.max(0, Math.floor(remapped * (SCROLL_FRAMES_COUNT - 1)))
      );
    }

    if (itemIdx !== targetItemIndex) {
      targetItemIndex = itemIdx;
      loadItem(itemIdx, true);
    }
    drawItem(targetItemIndex);

    // Étape active d'après l'image affichée
    let stepIndex = 0;
    for (let i = 1; i < steps.length; i++) if (itemIdx > STEP_BOUNDS[i]) stepIndex = i;
    setStepTexts(steps[stepIndex]);

    // Indicateur de progression : un segment par étape, qui se remplit
    segFills.forEach((fill, i) => {
      const v = Math.min(Math.max((itemIdx - STEP_BOUNDS[i]) / (STEP_BOUNDS[i + 1] - STEP_BOUNDS[i]), 0), 1);
      fill.style.transform = `scaleX(${v})`;
    });
    if (stepCount) stepCount.textContent = `0${stepIndex + 1} / 0${steps.length}`;
    stepProgress?.setAttribute("aria-valuenow", String(stepIndex + 1));
  }
}

function scheduleScrollUpdate() {
  if (!rafId) rafId = requestAnimationFrame(updateScrollUI);
}

window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
window.addEventListener("resize", scheduleScrollUpdate);
backToTop?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

preloadGradually().then(updateScrollUI);
updateScrollUI();
