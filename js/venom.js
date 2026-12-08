/* Venom CTA interaction — glossy black liquid tendrils inspired by the supplied Framer preview. */
(function () {
  'use strict';
  var hero = document.querySelector('.hero');
  var btn = document.querySelector('.hero .actions .btn.p');
  if (!hero || !btn || btn.dataset.venomReady) return;
  btn.dataset.venomReady = '1';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var style = document.createElement('style');
  style.textContent = [
    '.hero .actions .btn.p.venom-on{position:relative!important;z-index:4!important;isolation:isolate!important;overflow:visible!important;border-radius:999px!important;background:linear-gradient(180deg,#282c2a 0%,#111513 38%,#020403 100%)!important;color:#f5fff8!important;border:1px solid rgba(90,255,165,.48)!important;box-shadow:inset 0 1px 1px rgba(255,255,255,.36),inset 0 -5px 10px rgba(0,0,0,.9),0 5px 18px rgba(0,0,0,.42),0 0 14px rgba(0,220,115,.12)!important;text-shadow:0 1px 2px #000!important}',
    '.hero .actions .btn.p.venom-on:before{content:"";position:absolute;inset:2px 8px auto;height:38%;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.23),rgba(255,255,255,.025),transparent);pointer-events:none;z-index:0}',
    '.hero .actions .btn.p.venom-on:after{content:"";position:absolute;left:18%;right:18%;bottom:-2px;height:2px;border-radius:50%;background:rgba(0,235,120,.7);filter:blur(3px);pointer-events:none}',
    '.hero .actions .btn.p.venom-on>*{position:relative;z-index:2}',
    '.vn-filaments{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:3;overflow:visible}',
    '.vn-goo{fill:url(#vnGoo);stroke:#020403;stroke-width:.85;stroke-linejoin:round;filter:url(#vnShadow)}',
    '.vn-gloss{fill:none;stroke:url(#vnShine);stroke-width:1.05;stroke-linecap:round;opacity:.82}',
    '.vn-glint{fill:none;stroke:rgba(180,205,190,.34);stroke-width:.48;stroke-linecap:round;opacity:.62}'
  ].join('');
  document.head.appendChild(style);
  btn.classList.add('venom-on');

  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'vn-filaments');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
  var defs = document.createElementNS(NS, 'defs');
  defs.innerHTML =
    '<linearGradient id="vnGoo" x1="0" y1="0" x2="0.9" y2="1">' +
      '<stop offset="0" stop-color="#343a37"/><stop offset=".16" stop-color="#090c0a"/>' +
      '<stop offset=".56" stop-color="#010302"/><stop offset=".82" stop-color="#111714"/>' +
      '<stop offset="1" stop-color="#000"/>' +
    '</linearGradient>' +
    '<linearGradient id="vnShine" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" stop-color="#d8e8dd" stop-opacity="0"/>' +
      '<stop offset=".25" stop-color="#b8c9be" stop-opacity=".52"/>' +
      '<stop offset=".58" stop-color="#65766b" stop-opacity=".18"/>' +
      '<stop offset="1" stop-color="#fff" stop-opacity="0"/>' +
    '</linearGradient>' +
    '<filter id="vnShadow" x="-80%" y="-80%" width="260%" height="260%">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="1.25" result="blur"/>' +
      '<feOffset dy="1.5" result="offset"/>' +
      '<feComponentTransfer><feFuncA type="linear" slope=".75"/></feComponentTransfer>' +
      '<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>' +
    '</filter>';
  svg.appendChild(defs);
  document.body.appendChild(svg);

  var count = 7, tendrils = [];
  for (var i = 0; i < count; i++) {
    var group = document.createElementNS(NS, 'g');
    var body = document.createElementNS(NS, 'path');
    body.setAttribute('class', 'vn-goo');
    var gloss = document.createElementNS(NS, 'path');
    gloss.setAttribute('class', 'vn-gloss');
    var glint = document.createElementNS(NS, 'path');
    glint.setAttribute('class', 'vn-glint');
    group.appendChild(body); group.appendChild(gloss); group.appendChild(glint);
    svg.appendChild(group);
    tendrils.push({ body: body, gloss: gloss, glint: glint, slot: i - (count - 1) / 2 });
  }

  var pointer = null, active = false, progress = 0, raf = 0, last = 0;
  function wake() { if (!reduced && !raf) raf = requestAnimationFrame(tick); }
  function track(x, y) {
    var bounds = hero.getBoundingClientRect();
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
      active = false; pointer = null; wake(); return;
    }
    pointer = { x: x, y: y }; active = true; wake();
  }
  hero.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') track(e.clientX, e.clientY);
  }, { passive: true });
  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') track(e.clientX, e.clientY);
  }, { passive: true });
  hero.addEventListener('pointerup', function () { active = false; pointer = null; wake(); }, { passive: true });
  hero.addEventListener('pointerleave', function () { active = false; pointer = null; wake(); }, { passive: true });
  hero.addEventListener('touchstart', function (e) {
    var t = e.touches[0]; if (t) track(t.clientX, t.clientY);
  }, { passive: true });
  hero.addEventListener('touchmove', function (e) {
    var t = e.touches[0]; if (t) track(t.clientX, t.clientY);
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach(function (name) {
    hero.addEventListener(name, function () { active = false; pointer = null; wake(); }, { passive: true });
  });

  function edgePoint(rect, target) {
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var dx = target.x - cx, dy = target.y - cy;
    var rx = rect.width * .48, ry = rect.height * .48;
    var scale = 1 / Math.max(Math.abs(dx) / rx, Math.abs(dy) / ry, .0001);
    return { x: cx + dx * scale, y: cy + dy * scale, cx: cx, cy: cy };
  }
  function ribbon(a, b, bend, width, tip) {
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.max(1, Math.hypot(dx, dy));
    var nx = -dy / len, ny = dx / len;
    var c1 = { x: a.x + dx * .30 + nx * bend, y: a.y + dy * .30 + ny * bend };
    var c2 = { x: a.x + dx * .72 - nx * bend * .32, y: a.y + dy * .72 - ny * bend * .32 };
    var w0 = width, w1 = Math.max(.18, tip);
    var left = 'M' + (a.x + nx*w0) + ' ' + (a.y + ny*w0) +
      ' C' + (c1.x + nx*w0*.8) + ' ' + (c1.y + ny*w0*.8) + ' ' +
      (c2.x + nx*w1*1.5) + ' ' + (c2.y + ny*w1*1.5) + ' ' +
      (b.x + nx*w1) + ' ' + (b.y + ny*w1);
    var right = ' C' + (c2.x - nx*w1*1.5) + ' ' + (c2.y - ny*w1*1.5) + ' ' +
      (c1.x - nx*w0*.8) + ' ' + (c1.y - ny*w0*.8) + ' ' +
      (a.x - nx*w0) + ' ' + (a.y - ny*w0) + ' Z';
    return { d: left + right, shine: 'M' + (a.x + nx*w0*.28) + ' ' + (a.y + ny*w0*.28) +
      ' C' + (c1.x + nx*w0*.2) + ' ' + (c1.y + ny*w0*.2) + ' ' +
      (c2.x + nx*w1*.45) + ' ' + (c2.y + ny*w1*.45) + ' ' +
      (b.x + nx*w1*.4) + ' ' + (b.y + ny*w1*.4) };
  }

  function tick(now) {
    last = now;
    var rect = btn.getBoundingClientRect();
    var target = active && pointer ? pointer : null;
    var edge = target ? edgePoint(rect, target) : null;
    var dx = target && edge ? target.x - edge.x : 0;
    var dy = target && edge ? target.y - edge.y : 0;
    var distance = Math.hypot(dx, dy);
    var desired = edge && distance > 20 ? 1 : 0;
    progress += (desired - progress) * (desired > progress ? .20 : .105);
    svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);

    tendrils.forEach(function (item, index) {
      if (!edge || progress < .012 || distance < 1) {
        item.body.setAttribute('d', ''); item.gloss.setAttribute('d', ''); item.glint.setAttribute('d', ''); return;
      }
      var ux = dx / distance, uy = dy / distance, px = -uy, py = ux;
      var slot = item.slot;
      var spread = slot * 3.5;
      var start = { x: edge.x + px * spread, y: edge.y + py * spread };
      var lengthFactor = (.57 + ((index * 7) % 5) * .095);
      var reach = Math.min(distance * .88, 145 + index * 12) * progress * lengthFactor;
      var sideDrift = Math.sin(now * .002 + index * 1.7) * (5 + index * 1.1);
      var end = {
        x: start.x + ux * reach + px * (sideDrift + slot * 4),
        y: start.y + uy * reach + py * (sideDrift + slot * 4)
      };
      var bend = Math.sin(now * .0018 + index * 2.1) * (9 + index * 2.2) + slot * 2.5;
      var width = (2.8 + (index % 3) * 1.25) * progress;
      var shape = ribbon(start, end, bend, width, .22 + (index % 2) * .18);
      item.body.setAttribute('d', shape.d);
      item.gloss.setAttribute('d', shape.shine);
      item.glint.setAttribute('d', 'M' + (start.x + ux*3) + ' ' + (start.y + uy*3) +
        ' Q' + (start.x + ux*reach*.30 + px*bend*.7) + ' ' +
        (start.y + uy*reach*.30 + py*bend*.7) + ' ' +
        (start.x + ux*reach*.55 + px*(sideDrift+bend*.2)) + ' ' +
        (start.y + uy*reach*.55 + py*(sideDrift+bend*.2)));
    });
    if (progress > .01 || desired) raf = requestAnimationFrame(tick);
    else { raf = 0; last = 0; }
  }

  window.addEventListener('resize', function () {
    svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
  }, { passive: true });
  if (reduced) svg.style.display = 'none';
})();