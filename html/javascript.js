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
    threshold: 0.3,                 
    rootMargin: "0px 0px -10% 0px"
  }
);

document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

//goals
  const section = document.querySelector('.scroll');
  const goals = section.querySelectorAll('.goal');
  const details = section.querySelectorAll('.goaldetail');

  function setActive(i) {
    goals.forEach((g, n) => g.classList.toggle('active', n === i));
    details.forEach((d, n) => d.classList.toggle('active', n === i));
  }

  function update() {
    const top = section.getBoundingClientRect().top;            // distance from top of screen
    const scrollable = section.offsetHeight - window.innerHeight; // how far we can scroll inside it
    const progress = Math.min(Math.max(-top / scrollable, 0), 0.999); // 0 to 1
    setActive(Math.floor(progress * goals.length));             // 0, 1, 2 or 3
  }

  window.addEventListener('scroll', update, { passive: true });
  update();

  // Clicking a circle scrolls to that goal
  goals.forEach((g, i) => {
    g.addEventListener('click', () => {
      const scrollable = section.offsetHeight - window.innerHeight;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: sectionTop + scrollable * (i + 0.5) / goals.length, behavior: 'smooth' });
    });
  });


const navbar = document.querySelector('.navbar');
  console.log('navbar found:', navbar);

  if (navbar) {
    function updateNavbar() {
      console.log('scrollY:', window.scrollY);
      navbar.classList.toggle('gone', window.scrollY > 20);
    }
    window.addEventListener('scroll', updateNavbar, { passive: true });
    updateNavbar();
  }