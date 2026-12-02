// ---------- reveal on scroll ----------
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, {
  threshold: 0,
  rootMargin: '0px 0px -12% 0px'
});

document.querySelectorAll('.revealgroup').forEach((group) => {
  group.querySelectorAll(':scope > .reveal').forEach((el, i) => {
    el.style.setProperty('--delay', `${Math.min(i, 5) * 0.15}s`);
  });
});

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
// groups of cards: one after another
document.querySelectorAll(".revealgroup").forEach((group) => {
  Array.from(group.children).forEach((item, index) => {
    item.classList.add("reveal");
    item.style.transitionDelay = `${index * 0.15}s`;

    // when the fade is done, remove the reveal styles so hover works normally
    item.addEventListener("transitionend", (event) => {
  if (event.propertyName === "opacity" && item.classList.contains("visible")) {
    item.classList.remove("reveal", "visible");
    item.style.transitionDelay = "";
  }
});
    observer.observe(item);
  });
});

// ---------- goals (only on pages that have it) ----------
const section = document.querySelector(".scroll");

if (section) {
  const goals = section.querySelectorAll(".goal");
  const details = section.querySelectorAll(".goaldetail");

  function setActive(i) {
    goals.forEach((g, n) => g.classList.toggle("active", n === i));
    details.forEach((d, n) => d.classList.toggle("active", n === i));
  }

  function update() {
    const top = section.getBoundingClientRect().top;
    const scrollable = section.offsetHeight - window.innerHeight;
    const progress = Math.min(Math.max(-top / scrollable, 0), 0.999);
    setActive(Math.floor(progress * goals.length));
  }

  window.addEventListener("scroll", update, { passive: true });
  update();

  // clicking a circle scrolls to that goal
  goals.forEach((g, i) => {
    g.addEventListener("click", () => {
      const scrollable = section.offsetHeight - window.innerHeight;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: sectionTop + (scrollable * (i + 0.5)) / goals.length,
        behavior: "smooth",
      });
    });
  });
}

// ---------- navbar hides after scrolling ----------
const navbar = document.querySelector(".navbar");

if (navbar) {
  function updateNavbar() {
    navbar.classList.toggle("gone", window.scrollY > 20);
  }
  window.addEventListener("scroll", updateNavbar, { passive: true });
  updateNavbar();
}