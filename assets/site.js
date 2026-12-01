(function () {
  'use strict';
  var root = document.documentElement;

  // theme toggle: flips between light and dark, remembers the choice
  var btn = document.querySelector('.theme');
  if (btn) btn.addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    document.dispatchEvent(new Event('themechange'));
  });

  // header rule once scrolled
  var top = document.querySelector('.top');
  function onScroll() { top.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // highlight the section in view
  var links = {};
  document.querySelectorAll('.nav a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var a = links[e.target.id];
      if (a) a.classList.toggle('active', e.isIntersecting);
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(links).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });

  // draw the skill icons in once they scroll into view
  var sk = document.querySelector('.skills');
  if (sk && 'IntersectionObserver' in window) {
    sk.classList.add('anim');
    var so = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { sk.classList.add('in'); so.disconnect(); }
    }, { threshold: 0.4 });
    so.observe(sk);
  }
})();
