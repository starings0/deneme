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
    },
    {
      id: 'kurumsal-model-3',
      name: 'Kurumsal Özel Baskılı Tişört',
      type: '%100 Penye Pamuk',
      color: 'Özel Renk',
      description: 'Kurumsal kimliğinize özel logo ve grafik uygulamalarıyla hazırlanan dayanıklı ve konforlu koleksiyon ürünü.',
      previewLabel: 'DTF / Serigrafi / Nakış',
      front: new URL('../public/assets/urun-3/front.png', import.meta.url).href,
      back: new URL('../public/assets/urun-3/back.png', import.meta.url).href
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

const \$ = selector => document.querySelector(selector);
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
  \$('#selected-index').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(states.length).padStart(2, '0');
  \$('#selected-name').textContent = item.name;
  \$('#selected-type').textContent = [item.type, item.color].filter(Boolean).join(' · ');
  \$('#previous').disabled = !ready || index === 0;
  \$('#next').disabled = !ready || index === states.length - 1;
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

  const positions
