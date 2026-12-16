import {rackPositions, slideStep} from './rack-layout.js';
import {mobileRailPositions, mobileSwipeDestination} from './mobile-rail.js';

const WHATSAPP_PHONE = '905011332727';

const catalog = {
  title: 'FREE TEKSTİL',
  timing: {intentMs: 90},
  items: [
    {
      id: 'kurumsal-tisort-1',
      name: 'Kurumsal Baskılı Bisiklet Yaka',
      type: '%100 Penye Pamuk',
      color: 'Beyaz',
      description: '1. sınıf 30/1 süprem penye kumaş üzerine yüksek dayanımlı özel baskılı kurumsal personel ve promosyon tişörtü.',
      previewLabel: 'DTF / Serigrafi / Emprime',
      front: new URL('../public/assets/urun-1/front.png.png', import.meta.url).href,
      back: new URL('../public/assets/urun-1/back.png.png', import.meta.url).href
    },
    {
      id: 'kurumsal-model-2',
      name: 'Kurumsal Polo Yaka Tişört',
      type: 'Lakost Pike Kumaş',
      color: 'Özel Renk',
      description: 'Nefes alabilen pamuklu pike dokuma, yaka ve kol ribanalı, kurumsal nakış ve baskıya uygun dayanıklı model.',
      previewLabel: 'Nakış / DTF Baskı',
      front: new URL('../public/assets/urun-2/front.png', import.meta.url).href,
      back: new URL('../public/assets/urun-2/back.png', import.meta.url).href
    }
  ]
};

const flipStyle = document.createElement('style');
flipStyle.textContent = `
  .garment {
    perspective: 1200px !important;
    width: var(--garment-width, 370px) !important;
    min-height: 400px !important;
    opacity: 1 !important;
    visibility: visible !important;
  }
  .garment .flip-inner {
    position: relative !important;
    display: block !important;
    width: 100% !important;
    height: 390px !important;
    margin-top: 26px !important;
    transform-style: preserve-3d !important;
    transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1) !important;
  }
  .garment.active .flip-inner,
  .garment:hover .flip-inner,
  .garment:focus-visible .flip-inner {
    transform: rotateY(180deg) !important;
  }
  .garment .flip-front,
  .garment .flip-back {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    object-fit: contain !important;
    opacity: 1 !important;
    visibility: visible !important;
    clip-path: none !important;
    backface-visibility: hidden !important;
    -webkit-backface-visibility: hidden !important;
  }
  .garment .flip-back {
    transform: rotateY(180deg) !important;
  }
`;
document.head.appendChild(flipStyle);

const $ = selector => document.querySelector(selector);
const rack = $('#rack'), holder = $('#rack-items');
const mobile = matchMedia('(max-width:700px)'), reduced = matchMedia('(prefers-reduced-motion:reduce)');
let states = [], active = -1, selected = 0, pending = -1, intentTimer, ready = false, raf = 0, lastTime = 0, drag = null, railOffset = 0, railVelocity = 0, suppressClickUntil = 0;

function buildWhatsAppUrl(item) {
  const text = `Merhaba Free Tekstil, "${item.name}" (${item.color}) modeli için adetli fiyat teklifi almak istiyorum.`;
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(text)}`;
}

function updateInfo(index) {
  selected = index;
  const item = catalog.items[index];
  $('#selected-index').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(states.length).padStart(2, '0');
  $('#selected-name').textContent = item.name;
  $('#selected-type').textContent = [item.type, item.color].filter(Boolean).join(' · ');
  $('#previous').disabled = !ready || index === 0;
  $('#next').disabled = !ready || index === states.length - 1;
}

function activate(index) {
  if (!ready) return;
  active = index;
  states.forEach((s, i) => {
    const isAct = i === index;
    s.button.classList.toggle('active', isAct);
    s.targetSpread = isAct ? 1 : 0;
    if (reduced.matches) s.spread = s.targetSpread;
  });
  if (index >= 0) updateInfo(index);
  wake();
}

function cancelIntent() {
  clearTimeout(intentTimer);
  intentTimer = undefined;
  pending = -1;
}

function intend(index) {
  if (!ready || pending === index || active === index) return;
  cancelIntent();
  pending = index;
  if (index < 0) { activate(-1); return; }
  intentTimer = setTimeout(() => { pending = -1; activate(index); }, catalog.timing.intentMs);
}

function targets() {
  const width = rack.clientWidth, garmentWidth = states[0]?.displayWidth || 370;
  if (mobile.matches) {
    return mobileRailPositions({
      width,
      items: states.map(s => ({half: s.displayWidth * (.08 + .35 * s.spread)})),
      focus: selected,
      offset: railOffset,
      gap: 12
    });
  }
  return rackPositions({count: states.length, width, garmentWidth, active, minimumSpread: 35});
}

function tick(time) {
  const dt = lastTime ? Math.min(50, time - lastTime) : 0;
  lastTime = time;
  let moving = false;

  if (mobile.matches && !drag) {
    const next = slideStep(railOffset, railVelocity, 0, dt, 23);
    railOffset = next.position;
    railVelocity = next.velocity;
    moving ||= Math.abs(railOffset) > .03 || Math.abs(railVelocity) > .2;
    if (!moving && active !== selected) intend(selected);
  }

  for (const s of states) {
    const diff = s.targetSpread - s.spread;
    if (Math.abs(diff) > 0.005) {
      s.spread += diff * Math.min(1, dt * 0.015);
      moving = true;
    } else {
      s.spread = s.targetSpread;
    }
  }

  const positions = targets();
  states.forEach((s, i) => {
    const next = reduced.matches
      ? {position: positions[i], velocity: 0}
      : slideStep(s.position, s.velocity, positions[i], dt, active < 0 ? 22 : 20);
    s.position = next.position;
    s.velocity = next.velocity;
    s.button.style.left = s.position + 'px';
    moving ||= Math.abs(s.position - positions[i]) > .03 || Math.abs(s.velocity) > .2;
  });

  if (moving) raf = requestAnimationFrame(tick);
  else { raf = 0; lastTime = 0; }
}

function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); }
function stop() { cancelAnimationFrame(raf); raf = 0; lastTime = 0; }

function layout() {
  if (!states.length) return;
  const displayWidth = mobile.matches ? 315 : innerWidth >= 1400 ? 400 : 370;
  states.forEach(s => {
    s.displayWidth = displayWidth;
    s.button.style.setProperty('--garment-width', displayWidth + 'px');
  });
  $('#interaction-hint').textContent = mobile.matches
    ? 'Kaydırarak gezinin · İncelemek için dokunun'
    : 'Üzerine gelerek çevirin · Detaylar için tıklayın';
  cancelIntent();
  drag = null;
  railOffset = 0;
  railVelocity = 0;
  const positions = targets();
  states.forEach((s, i) => {
    s.position = positions[i];
    s.velocity = 0;
    s.button.style.left = s.position + 'px';
  });
  activate(mobile.matches ? selected : -1);
  wake();
}

function hitAt(x) {
  let nearest = -1, best = Infinity;
  states.forEach((s, i) => {
    const d = Math.abs(x - s.position), half = i === active ? s.displayWidth * .43 : 160;
    if (d <= half && d < best) { nearest = i; best = d; }
  });
  return nearest;
}

rack.addEventListener('pointermove', event => {
  if (!ready || $('#product-dialog').open || $('#about-dialog').open) return;
  if (drag && event.pointerId === drag.id) {
    const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
    if (!drag.horizontal && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      drag.horizontal = true;
      rack.setPointerCapture(event.pointerId);
      cancelIntent();
      activate(-1);
    }
    if (!drag.horizontal) return;
    const now = performance.now();
    drag.velocity = (event.clientX - drag.lastX) / Math.max(1, now - drag.lastTime);
    drag.lastX = event.clientX;
    drag.lastTime = now;
    railOffset = dx;
    railVelocity = 0;
    wake();
    return;
  }
  if (!mobile.matches && event.pointerType !== 'touch') {
    intend(hitAt(event.clientX - rack.getBoundingClientRect().left));
  }
});

rack.addEventListener('pointerleave', () => {
  if (!mobile.matches && !drag) { cancelIntent(); activate(-1); }
});

rack.addEventListener('pointerdown', event => {
  if (!ready || !mobile.matches || event.button !== 0) return;
  const now = performance.now();
  drag = {id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastTime: now, velocity: 0, horizontal: false};
});

function endDrag(event) {
  if (!drag || event.pointerId !== drag.id) return;
  const previous = drag;
  drag = null;
  if (previous.horizontal) {
    const width = rack.clientWidth, positions = targets();
    const next = mobileSwipeDestination({positions, width, focus: selected, delta: railOffset, velocity: previous.velocity});
    const offset = positions[next] - width / 2;
    selected = next;
    railOffset = offset;
    railVelocity = 0;
    updateInfo(next);
    suppressClickUntil = performance.now() + 450;
    if (rack.hasPointerCapture(event.pointerId)) rack.releasePointerCapture(event.pointerId);
    if (reduced.matches) railOffset = 0;
    wake();
  }
}

rack.addEventListener('pointerup', endDrag);
rack.addEventListener('pointercancel', event => {
  if (drag?.id === event.pointerId) { drag = null; railOffset = 0; railVelocity = 0; wake(); }
});

rack.addEventListener('click', event => {
  if (!ready || performance.now() < suppressClickUntil) return;
  const button = event.target.closest('.garment');
  if (!button) return;
  const index = Number(button.dataset.index);
  if (mobile.matches && index !== selected) { browse(index); return; }
  openProduct(index);
});

function browse(index) {
  if (!ready) return;
  index = Math.max(0, Math.min(states.length - 1, index));
  cancelIntent();
  if (mobile.matches) {
    const p = targets();
    railOffset = p[index] - rack.clientWidth / 2;
    railVelocity = 0;
    selected = index;
    activate(-1);
    if (reduced.matches) railOffset = 0;
    updateInfo(index);
    wake();
  } else {
    activate(index);
  }
}

$('#previous').addEventListener('click', () => browse(selected - 1));
$('#next').addEventListener('click', () => browse(selected + 1));
$('#inspect').addEventListener('click', () => openProduct(selected));

function detailSide(back) {
  const item = catalog.items[selected];
  $('#detail-image').src = back && item.back ? item.back : item.front;
  $('#detail-image').alt = item.name + ' — ' + (back ? 'Arka Yüz' : 'Ön Yüz');
  $('#view-front').setAttribute('aria-pressed', String(!back));
  $('#view-back').setAttribute('aria-pressed', String(back));
}

function openProduct(index) {
  if (!ready) return;
  cancelIntent();
  activate(index);
  const item = catalog.items[index];
  $('#product-title').textContent = item.name;
  $('#product-type').textContent = item.type || '';
  $('#product-description').textContent = item.description || '';
  $('#product-color').textContent = item.color || '—';
  $('#product-preview').textContent = item.previewLabel || 'Özel Baskı';
  $('#view-back').hidden = !item.back;
  $('#view-back').disabled = !item.back;
  const link = $('#product-link');
  link.href = buildWhatsAppUrl(item);
  link.hidden = false;
  detailSide(false);
  $('#product-dialog').showModal();
}

$('#view-front').addEventListener('click', () => detailSide(false));
$('#view-back').addEventListener('click', () => detailSide(true));
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => document.getElementById(button.dataset.close).close()));
$('#about-open').addEventListener('click', () => { cancelIntent(); $('#about-dialog').showModal(); });
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('close', () => { if (!mobile.matches) activate(-1); });
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});

addEventListener('resize', layout);
mobile.addEventListener('change', layout);
reduced.addEventListener('change', () => activate(active));
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelIntent(); stop(); } else wake(); });

async function boot() {
  try {
    $('#site-title').firstChild.textContent = catalog.title;
    $('#load-counter').textContent = `0 / ${catalog.items.length}`;

    for (const [i, item] of catalog.items.entries()) {
      const button = document.createElement('button');
      button.className = 'garment';
      button.dataset.index = String(i);
      button.setAttribute('aria-label', 'İncele: ' + item.name);
      button.disabled = true;

      const wire = document.createElement('span');
      wire.className = 'wire';
      wire.setAttribute('aria-hidden', 'true');

      const flipInner = document.createElement('span');
      flipInner.className = 'flip-inner';

      const frontImg = document.createElement('img');
      frontImg.className = 'flip-front';
      frontImg.src = item.front;
      frontImg.alt = item.name + ' ön görünüm';

      const backImg = document.createElement('img');
      backImg.className = 'flip-back';
      backImg.src = item.back || item.front;
      backImg.alt = item.name + ' arka görünüm';

      flipInner.append(frontImg, backImg);
      button.append(wire, flipInner);
      holder.append(button);

      const state = {button, position: 0, velocity: 0, displayWidth: 370, spread: 0, targetSpread: 0};
      button.addEventListener('focus', () => { if (button.matches(':focus-visible')) browse(i); });
      button.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const next = Math.max(0, Math.min(states.length - 1, i + (event.key === 'ArrowRight' ? 1 : -1)));
          states[next].button.focus();
          browse(next);
        }
      });
      states.push(state);
    }

    layout();
    let loaded = 0;
    await Promise.all(states.map(async (s, i) => {
      const item = catalog.items[i];
      await Promise.all([item.front, item.back].filter(Boolean).map(src => new Promise(resolve => {
        const img = new Image();
        img.onload = resolve;
        img.onerror = resolve;
        img.src = src;
      })));
      s.button.classList.add('ready');
      $('#load-counter').textContent = `${++loaded} / ${states.length}`;
    }));

    ready = true;
    states.forEach(s => s.button.disabled = false);
    rack.setAttribute('aria-busy', 'false');
    $('#load-state').hidden = true;
    $('#inspect').disabled = false;
    updateInfo(selected);
    layout();
    document.documentElement.dataset.ready = 'true';
  } catch (error) {
    $('#load-text').textContent = 'Önizlemeler yüklenemedi';
    $('#load-counter').textContent = 'Dosya yollarını kontrol edin';
    rack.setAttribute('aria-busy', 'false');
    console.error(error);
  }
}

boot();
