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

//Gifs
const icons = document.querySelectorAll(".sdg");
const canHover = window.matchMedia("(hover: hover)").matches;

const play = (img) => {
    icons.forEach(stop);
    img.src = img.dataset.gif + "?t=" + Date.now();
    img.closest(".sdg-item").classList.add("open");
};
const stop = (img) => {
    img.src = img.dataset.still;
    img.closest(".sdg-item").classList.remove("open");
};

icons.forEach((img) => {
    if (canHover) {
        img.addEventListener("mouseenter", () => play(img));
        img.addEventListener("mouseleave", () => stop(img));
        img.addEventListener("focus", () => play(img));
        img.addEventListener("blur", () => stop(img));
    } else {
        img.addEventListener("click", () => {
            const wasOpen = img.closest(".sdg-item").classList.contains("open");
            icons.forEach(stop);
            if (!wasOpen) play(img);
        });
    }
});

// fade and slide the icons in when they scroll into view
const items = document.querySelectorAll(".sdg-item");

items.forEach((item, i) => {
    item.classList.add("hidden");
    item.style.transitionDelay = i * 0.12 + "s";
});

function showItems() {
    items.forEach((item) => {
        if (item.getBoundingClientRect().top < window.innerHeight - 50) {
            item.classList.remove("hidden");
        }
    });
}

window.addEventListener("scroll", showItems);
window.addEventListener("load", showItems);




//glb or video in model slot
const viewer = document.getElementById("houseViewer");
const video = document.getElementById("houseVideo");

if (viewer && video) {
    viewer.addEventListener("error", () => {
        viewer.hidden = true;
        video.hidden = false;
        video.play();
    });
}