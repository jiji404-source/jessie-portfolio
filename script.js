(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Opening the files by double-click: folders don't load index.html on their own
  if (location.protocol === 'file:') {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (/^(https?:|mailto:|#)/.test(h)) return;
      a.setAttribute('href', h.replace(/(^|\/)(#.*)?$/, '$1index.html$2'));
    });
  }

  // Every line appears on its own as it scrolls into view, one after another
  var STEP = 70;    // ms between lines
  var LONGEST = 900; // a full screen of lines never takes longer than this to start
  if (!calm && 'IntersectionObserver' in window) {
    var words = new Map(); // word span -> its paragraph

    var io = new IntersectionObserver(function (entries) {
      var lines = [];
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var p = words.get(e.target);
        var last = lines[lines.length - 1];
        // words on the same row of the same paragraph move together
        if (p && last && last.p === p && Math.abs(last.y - e.target.offsetTop) < 4) last.els.push(e.target);
        else lines.push({ p: p, y: e.target.offsetTop, els: [e.target] });
      });
      var step = Math.min(STEP, LONGEST / lines.length);
      lines.forEach(function (line, n) {
        line.els.forEach(function (el) {
          el.style.transitionDelay = n * step + 'ms';
          el.classList.add('in');
        });
        if (line.p) {
          line.p.left -= line.els.length;
          // once a paragraph is fully shown, put its plain text back
          if (!line.p.left) setTimeout(function () { line.p.el.textContent = line.p.text; }, n * step + 1100);
        } else {
          setTimeout(function () { line.els[0].style.transitionDelay = ''; }, n * step + 1100);
        }
      });
    }, { rootMargin: '0px 0px -5% 0px' });

    // Paragraphs and quotes: wrap each word so rows can move separately
    var text = document.querySelectorAll('.body, .quote blockquote');
    text.forEach(function (el) {
      var p = { el: el, text: el.textContent, left: 0 };
      var html = document.createDocumentFragment();
      (p.text.match(/\s+|[^\s\u2013\u2014-]*[\u2013\u2014-]+|[^\s\u2013\u2014-]+/g) || []).forEach(function (t) {
        if (/^\s/.test(t)) { html.appendChild(document.createTextNode(t)); return; }
        var w = document.createElement('span');
        w.className = 'line word';
        w.textContent = t;
        words.set(w, p);
        p.left++;
        html.appendChild(w);
      });
      el.textContent = '';
      el.appendChild(html);
    });

    // Everything else that counts as one line
    document.querySelectorAll('.list h2, .rows > li, .skills li, .about-label, .stats > div, .photos img, .contact .half > div, .meta, .quote img, .quote p')
      .forEach(function (el) { el.classList.add('line'); });

    // A block made of lines no longer moves as a whole
    document.querySelectorAll('.reveal').forEach(function (el) {
      if (el.querySelector('.line')) el.classList.remove('reveal');
    });

    var start = function () {
      document.querySelectorAll('.line, .reveal').forEach(function (el) { io.observe(el); });
    };
    var fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1200); })]).then(start);
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  // 3D tilt on the next-work card and the footer name, driven by scroll
  var next = document.querySelector('.next');
  var name = document.querySelector('.foot .name');
  function top(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
  function progress(el) {
    return Math.min(1, Math.max(0, (scrollY + innerHeight - top(el)) / el.offsetHeight));
  }
  function tilt() {
    if (next) {
      var p = progress(next);
      next.style.transform = p === 1 ? 'none' :
        'perspective(1200px) scale(' + (0.8 + 0.2 * p) + ') rotateX(' + (-60 * (1 - p)) + 'deg)';
    }
    if (name) {
      var q = 1 - progress(name);
      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) q = 0;
      name.style.transform = q === 0 ? 'none' :
        'perspective(1200px) translateY(' + 30 * q + 'px) rotateX(' + 10 * q + 'deg)';
    }
  }
  if (!calm) {
    var queued = false;
    var ask = function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; tilt(); });
    };
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    addEventListener('load', ask);
    tilt();
  }

  // Phone nav: lighter fade while it sits over a project's hero photo
  var hero = document.querySelector('.hero');
  var nav = document.querySelector('.nav');
  if (hero && nav) {
    var over = function () { nav.classList.toggle('over', scrollY < hero.offsetHeight - 60); };
    addEventListener('scroll', over, { passive: true });
    over();
  }

  // iPhone and iPad: pin the nav with position: fixed once it reaches the top. Safari keeps fixed elements steadier than sticky ones while its toolbars move.
  var home = document.querySelector('.nav.home');
  if (home && matchMedia('(hover: none) and (pointer: coarse)').matches) {
    var slot = document.createElement('div');
    slot.style.display = 'flow-root';
    home.parentNode.insertBefore(slot, home);
    slot.appendChild(home);
    var pin = function () {
      var edge = matchMedia('(max-width: 809.98px)').matches ? 8 : 19;
      var on = slot.getBoundingClientRect().top <= edge;
      if (on === home.classList.contains('pinned')) return;
      slot.style.height = on ? slot.offsetHeight + 'px' : '';
      home.classList.toggle('pinned', on);
    };
    addEventListener('scroll', pin, { passive: true });
    addEventListener('resize', pin);
    pin();
  }

  // Copy Email
  document.querySelectorAll('.copy').forEach(function (b) {
    var timer;
    b.addEventListener('click', function () {
      var text = b.dataset.email;
      var done = function () {
        b.classList.add('done');
        b.querySelector('.sr').textContent = 'Email copied';
        clearTimeout(timer);
        timer = setTimeout(function () {
          b.classList.remove('done');
          b.querySelector('.sr').textContent = '';
        }, 2000);
      };
      var fallback = function () {
        var t = document.createElement('textarea');
        t.value = text; t.style.position = 'fixed'; t.style.opacity = 0;
        document.body.appendChild(t); t.select();
        var ok = document.execCommand('copy');
        t.remove(); b.focus();
        if (ok) done();
      };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, fallback);
      else fallback();
    });
  });
})();
