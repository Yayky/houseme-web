console.log("script loaded");
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  },
  {
    threshold: 0.3,                 // wait until 30% of the element is visible
    rootMargin: "0px 0px -10% 0px"  // and it's above the bottom 10% of the screen
  }
);

document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));