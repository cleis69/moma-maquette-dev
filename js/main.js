/* MO'MA Rooftop Marrakech : ouverture (la porte, la réservation express), statut d'ouverture, menu, onglets
   de la carte, plan de marche et réservation via WhatsApp. Aucune dépendance. */
(() => {
  'use strict';

  /* ---------- Réglages : à modifier ici si les horaires changent ---------- */
  const CONFIG = {
    timeZone: 'Africa/Casablanca',
    whatsapp: '212634405984',          // numéro qui reçoit les réservations
    opensAt: 10 * 60,                  // 10h00, en minutes
    closesAt: 24 * 60,                 // minuit
    closedDays: [1],                   // 0 = dimanche, 1 = lundi…
    firstSlot: 10 * 60,                // premier créneau réservable
    lastSlot: 22 * 60 + 30,            // dernier créneau réservable (22h30)
    slotStep: 30,                      // minutes entre deux créneaux
    leadTime: 30,                      // délai minimum avant un créneau du jour
    maxGuests: 40
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad = n => String(n).padStart(2, '0');
  const isOpenDay = day => !CONFIG.closedDays.includes(day);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Textes : la langue suit <html lang="…"> de la page ---------- */
  const TEXTS = {
    fr: {
      locale: 'fr-FR',
      days: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
      tomorrow: 'demain',
      open: "Ouvert maintenant · jusqu'à minuit",
      opensToday: "Fermé · ouvre aujourd'hui à 10h",
      closed: (monday, when) => `${monday ? 'Fermé le lundi' : 'Fermé'} · ouvre ${when} à 10h`,
      openMenu: 'Ouvrir le menu',
      closeMenu: 'Fermer le menu',
      todayShort: 'auj.',
      closedShort: 'fermé',
      otherDate: 'Autre date',
      quick: {
        today: evening => evening ? 'Ce soir' : "Aujourd'hui",
        tomorrow: 'Demain',
        guests: n => `${n} pers.`,
        when: (kind, date, evening) => kind === 'today' ? `${evening ? 'ce soir' : "aujourd'hui"}, ${date}` : kind === 'tomorrow' ? `demain, ${date}` : `le ${date}`,
        message: (n, when) => `Bonjour MO'MA, je souhaite réserver une table pour ${n} ${n > 1 ? 'personnes' : 'personne'} ${when}. Quelles heures sont possibles ?`
      },
      noSlot: "Plus de créneau aujourd'hui",
      errName: "Indiquez votre nom pour que l'équipe puisse confirmer la table.",
      errDate: 'Choisissez une date.',
      errPast: "Cette date est passée. Choisissez une date à partir d'aujourd'hui.",
      errMonday: "MO'MA est fermé le lundi. Choisissez un jour du mardi au dimanche.",
      errNoSlot: 'Plus de créneau disponible ce jour-là. Choisissez une autre date.',
      errGuests: max => `Indiquez le nombre de personnes, de 1 à ${max}.`,
      time: min => `${Math.floor(min / 60)}h${pad(min % 60)}`,
      hello: "Bonjour MO'MA, je souhaite réserver une table.",
      labels: { name: 'Nom', date: 'Date', time: 'Heure', guests: 'Personnes', occasion: 'Occasion', message: 'Message' },
      sep: ' : ',
      thanks: 'Merci !',
      doneOpened: { title: 'Votre message est prêt dans WhatsApp.', text: "Envoyez-le : l'équipe vous confirme la table par retour. WhatsApp ne s'est pas ouvert ?", link: 'Rouvrir WhatsApp' },
      doneBlocked: { title: 'Votre message est prêt.', text: "Ouvrez WhatsApp pour l'envoyer : l'équipe vous confirme la table par retour.", link: 'Ouvrir WhatsApp' }
    },
    en: {
      locale: 'en-GB',
      days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      tomorrow: 'tomorrow',
      open: 'Open now · until midnight',
      opensToday: 'Closed · opens today at 10am',
      closed: (monday, when) => `${monday ? 'Closed on Mondays' : 'Closed'} · opens ${when} at 10am`,
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      todayShort: 'today',
      closedShort: 'closed',
      otherDate: 'Other date',
      quick: {
        today: evening => evening ? 'Tonight' : 'Today',
        tomorrow: 'Tomorrow',
        guests: n => `${n} ${n > 1 ? 'guests' : 'guest'}`,
        when: (kind, date, evening) => kind === 'today' ? `${evening ? 'tonight' : 'today'}, ${date}` : kind === 'tomorrow' ? `tomorrow, ${date}` : `on ${date}`,
        message: (n, when) => `Hello MO'MA, I'd like to book a table for ${n} ${when}. What times are available?`
      },
      noSlot: 'No more times today',
      errName: 'Enter your name so the team can confirm your table.',
      errDate: 'Choose a date.',
      errPast: 'This date has passed. Choose today or a later date.',
      errMonday: "MO'MA is closed on Mondays. Choose a day from Tuesday to Sunday.",
      errNoSlot: 'No more times available that day. Choose another date.',
      errGuests: max => `Enter the number of guests, from 1 to ${max}.`,
      time: min => { const h = Math.floor(min / 60); return `${h % 12 || 12}:${pad(min % 60)} ${h < 12 ? 'am' : 'pm'}`; },
      hello: "Hello MO'MA, I'd like to book a table.",
      labels: { name: 'Name', date: 'Date', time: 'Time', guests: 'Guests', occasion: 'Occasion', message: 'Message' },
      sep: ': ',
      thanks: 'Thank you!',
      doneOpened: { title: 'Your message is ready in WhatsApp.', text: "Send it and the team will confirm your table. WhatsApp didn't open?", link: 'Open WhatsApp again' },
      doneBlocked: { title: 'Your message is ready.', text: 'Open WhatsApp to send it, and the team will confirm your table.', link: 'Open WhatsApp' }
    }
  };
  const T = TEXTS[(document.documentElement.lang || 'fr').toLowerCase().startsWith('en') ? 'en' : 'fr'];

  /* Heure locale de Marrakech, quel que soit le fuseau du visiteur */
  function marrakechNow() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: CONFIG.timeZone, weekday: 'short', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date());
    const get = type => parts.find(p => p.type === type).value;
    const hour = Number(get('hour')) % 24;
    const y = Number(get('year')), m = Number(get('month')), d = Number(get('day'));
    return {
      day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')),
      minutes: hour * 60 + Number(get('minute')),
      iso: `${y}-${pad(m)}-${pad(d)}`
    };
  }

  const isoToDate = iso => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  };
  const dateToIso = date => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  const addDays = (iso, n) => { const d = isoToDate(iso); d.setUTCDate(d.getUTCDate() + n); return dateToIso(d); };
  const dayOf = iso => isoToDate(iso).getUTCDay();
  const formatDate = iso => new Intl.DateTimeFormat(T.locale, {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long'
  }).format(isoToDate(iso));
  const formatTime = T.time;

  /* ---------- Statut « ouvert / fermé » + jour du tableau des horaires ---------- */
  function renderStatus() {
    const now = marrakechNow();
    const el = $('[data-status]');
    if (el) {
      let state, text;
      if (isOpenDay(now.day) && now.minutes >= CONFIG.opensAt && now.minutes < CONFIG.closesAt) {
        state = 'open'; text = T.open;
      } else if (isOpenDay(now.day) && now.minutes < CONFIG.opensAt) {
        state = 'soon'; text = T.opensToday;
      } else {
        let i = 1;
        while (!isOpenDay((now.day + i) % 7) && i < 7) i++;
        const when = i === 1 ? T.tomorrow : T.days[(now.day + i) % 7];
        state = 'closed';
        text = T.closed(now.day === 1, when);
      }
      el.dataset.state = state;
      $('[data-status-text]', el).textContent = text;
    }
    $$('[data-hours] tr').forEach(row => row.classList.toggle('is-today', Number(row.dataset.day) === now.day));
  }
  renderStatus();
  setInterval(renderStatus, 60 * 1000);

  /* ---------- En-tête : bordure au défilement + menu mobile ---------- */
  const top = $('[data-top]');
  const onScroll = () => top && top.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const toggle = $('.top__toggle');
  const nav = $('#nav');
  if (toggle && nav) {
    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      $('.sr-only', toggle).textContent = open ? T.closeMenu : T.openMenu;
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
  }

  /* ---------- Photos et titres : ils se dévoilent en arrivant à l'écran ---------- */
  const toReveal = $$('.section .h2, .intro__arch, .stamp, .coins__track, .plates, .soirees__photo');
  if ('IntersectionObserver' in window && !reduceMotion) {
    toReveal.forEach(el => el.classList.add('reveal'));
    const io = new IntersectionObserver(entries => {
      entries.filter(en => en.isIntersecting).forEach((en, i) => {
        en.target.style.setProperty('--delay', `${Math.min(i, 5) * 0.08}s`);
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    toReveal.forEach(el => io.observe(el));
  }

  /* ---------- Liens WhatsApp avec message pré-rempli ---------- */
  const waUrl = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  $$('a[data-wa]').forEach(a => {
    const number = (a.getAttribute('href').match(/wa\.me\/(\d+)/) || [])[1] || CONFIG.whatsapp;
    a.href = waUrl(number, a.dataset.wa);
  });

  /* ---------- Ouverture : la réservation express du panneau ----------
     Les trois prochains jours d'ouverture (jamais le lundi), le nombre de personnes, et le
     bouton ouvre WhatsApp avec le message prêt. L'heure exacte se règle ensuite avec l'équipe.
     Sans JavaScript, le panneau garde ses deux boutons « Réserver » et « La carte ». */
  const hero = $('.hero');
  const quick = $('[data-quick]');
  if (hero && quick) {
    const Q = T.quick;
    const chips = $('[data-quick-days]', quick);
    const count = $('[data-quick-n]', quick);
    const go = $('[data-quick-go]', quick);
    const minus = $('[data-quick-step="-1"]', quick);
    const plus = $('[data-quick-step="1"]', quick);
    const dayFormat = opts => iso => new Intl.DateTimeFormat(T.locale, { timeZone: 'UTC', ...opts }).format(isoToDate(iso));
    const shortDay = dayFormat({ weekday: 'short', day: 'numeric' });
    const weekday = dayFormat({ weekday: 'long' });
    let guests = 2;
    let days = [];
    let evening = false;

    const buildDays = () => {
      const now = marrakechNow();
      const picked = ($('input[name="qday"]:checked', quick) || {}).value;
      evening = now.minutes >= 17 * 60;
      days = [];
      for (let i = 0; days.length < 3 && i < 10; i++) {
        const iso = addDays(now.iso, i);
        if (!isOpenDay(dayOf(iso))) continue;
        if (i === 0 && now.minutes > CONFIG.lastSlot - CONFIG.leadTime) continue;
        const kind = i === 0 ? 'today' : i === 1 ? 'tomorrow' : 'later';
        const name = weekday(iso);
        days.push({ iso, kind, main: kind === 'today' ? Q.today(evening) : kind === 'tomorrow' ? Q.tomorrow : name.charAt(0).toUpperCase() + name.slice(1) });
      }
      chips.textContent = '';
      days.forEach((d, i) => {
        const label = document.createElement('label');
        label.className = 'qday';
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'qday';
        input.value = d.iso;
        input.checked = picked ? d.iso === picked : i === 0;
        input.setAttribute('aria-label', `${d.main}, ${formatDate(d.iso)}`);
        const main = document.createElement('span');
        main.className = 'qday__main';
        main.textContent = d.main;
        const sub = document.createElement('span');
        sub.className = 'qday__sub';
        sub.textContent = shortDay(d.iso);
        main.setAttribute('aria-hidden', 'true');
        sub.setAttribute('aria-hidden', 'true');
        label.append(input, main, sub);
        chips.append(label);
      });
      if (!$('input[name="qday"]:checked', quick)) $('input', chips).checked = true;
    };

    const renderQuick = () => {
      count.textContent = Q.guests(guests);
      minus.disabled = guests <= 1;
      plus.disabled = guests >= CONFIG.maxGuests;
      const iso = $('input[name="qday"]:checked', quick).value;
      const day = days.find(d => d.iso === iso) || days[0];
      go.href = waUrl(CONFIG.whatsapp, Q.message(guests, Q.when(day.kind, formatDate(day.iso), evening)));
    };

    buildDays();
    quick.hidden = false;
    hero.classList.add('has-quick');
    renderQuick();
    chips.addEventListener('change', renderQuick);
    [minus, plus].forEach(btn => btn.addEventListener('click', () => {
      guests = Math.min(Math.max(guests + Number(btn.dataset.quickStep), 1), CONFIG.maxGuests);
      renderQuick();
    }));
    // la page peut rester ouverte longtemps : « Ce soir » devient « Demain » au bon moment
    setInterval(() => { buildDays(); renderQuick(); }, 5 * 60 * 1000);
  }

  /* ---------- Ouverture : la porte s'ouvre au défilement ----------
     Les mesures sont prises sur l'ouverture posée (photo plein écran, panneau en bas), puis
     --p va de 0 (porte fermée, enseigne en haut) à 1 (porte ouverte, panneau en bas).
     Rien de tout cela si le visiteur a demandé moins d'animations. */
  const stage = hero && $('.hero__stage', hero);
  if (stage && !reduceMotion) {
    const board = $('.hero__board', hero);
    const sign = $('.sign', hero);
    const wordmark = $('.sign__wm', hero);
    const reviewsRow = $('.hero__reviews', hero);
    const smooth = t => t * t * (3 - 2 * t);
    // la porte, c'est pour le téléphone et la petite tablette ; sur ordinateur, l'arcade
    const doorMQ = window.matchMedia('(max-width: 900px)');
    let doorOn = false;
    let start = 0;
    let run = 1;
    let raf = 0;
    let lastW = 0;

    const updateDoor = () => {
      raf = 0;
      if (!doorOn) return;
      const raw = Math.min(Math.max((window.scrollY - start) / run, 0), 1);
      const p = smooth(raw);
      hero.style.setProperty('--p', p.toFixed(4));
      hero.classList.toggle('is-open', p > .9);
    };

    const layoutDoor = () => {
      hero.classList.remove('is-door', 'is-open');
      hero.style.removeProperty('--p');
      doorOn = false;
      if (!doorMQ.matches) { lastW = hero.clientWidth; return; }

      const css = getComputedStyle(document.documentElement);
      const bannerH = parseFloat(css.getPropertyValue('--banner-h')) || 0;
      // l'en-tête flotte sur téléphone : on mesure jusqu'où il descend sous le bandeau
      const headerEl = $('[data-top]');
      const headerH = headerEl ? headerEl.getBoundingClientRect().bottom - bannerH : 0;
      const stageH = hero.offsetHeight;
      const W = hero.clientWidth;
      const mobile = W <= 760;
      const padTop = parseFloat(getComputedStyle(board).paddingTop) || 0;

      // au départ, l'enseigne en grand : environ 230 px de large sur téléphone
      const markW = parseFloat(getComputedStyle(wordmark).width) || 1;   // un <svg> n'a pas d'offsetWidth
      const wanted = mobile ? Math.min(W * .58, 230) : markW * 1.1;
      let bs = Math.max(wanted / markW - 1, 0);
      // agrandies, les pastilles des avis doivent tenir dans la largeur de l'écran
      if (reviewsRow) bs = Math.min(bs, Math.max((W - 32) / reviewsRow.offsetWidth - 1, 0));
      // la porte commence sous l'enseigne et ses pastilles d'avis
      const head = reviewsRow ? reviewsRow.offsetTop + reviewsRow.offsetHeight - sign.offsetTop : sign.offsetHeight;
      const signTop = headerH + (mobile ? 26 : 48);
      const dt = signTop + head * (1 + bs) + (mobile ? 26 : 36);
      const db = mobile ? 72 : 90;
      const dh = Math.max(stageH - dt - db, 160);
      const dw = Math.min(W * .58, dh * .6);            // une porte plus haute que large
      const track = Math.round(stageH * (mobile ? .9 : .8));

      const set = (k, v) => hero.style.setProperty(k, v);
      set('--stage-h', `${stageH}px`);
      set('--track', `${track}px`);
      set('--bs', bs.toFixed(3));
      set('--bx', `${W / 2 - (board.offsetLeft + board.offsetWidth / 2)}px`);
      set('--by', `${signTop - board.offsetTop - padTop * (1 + bs)}px`);
      set('--dt', `${dt}px`);
      set('--db', `${db}px`);
      set('--ds', `${(W - dw) / 2}px`);
      set('--dr', `${dw / 2}px`);

      hero.classList.add('is-door');
      doorOn = true;
      start = hero.getBoundingClientRect().top + window.scrollY - bannerH;
      run = track * .85;
      lastW = W;
      updateDoor();
    };

    layoutDoor();
    if (document.fonts) document.fonts.ready.then(layoutDoor);
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(updateDoor); }, { passive: true });
    // la barre d'adresse du téléphone change la hauteur en défilant : on ne recalcule que si la largeur change
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (document.documentElement.clientWidth !== lastW) layoutDoor(); }, 150);
    });
    window.addEventListener('orientationchange', () => setTimeout(layoutDoor, 300));
    // au clavier : arriver dans le panneau ouvre la porte
    board.addEventListener('focusin', () => {
      if (doorOn && !hero.classList.contains('is-open')) window.scrollTo({ top: start + run, behavior: 'instant' });
    });

    // Un toucher (ou un clic) n'importe où sur la porte fermée : la page descend toute seule
    // jusqu'à la porte ouverte, et l'animation se joue d'un trait jusqu'au panneau de réservation.
    // Un geste du visiteur pendant ce temps (défilement, toucher, touche) l'arrête.
    let auto = 0;
    const stopAuto = () => { cancelAnimationFrame(auto); auto = 0; };
    const openDoor = byKeyboard => {
      stopAuto();
      const from = window.scrollY;
      const to = start + run;
      if (to <= from) return;
      const duration = 250 + 1050 * Math.min((to - from) / run, 1);
      const t0 = performance.now();
      const step = now => {
        const t = Math.min((now - t0) / duration, 1);
        window.scrollTo({ top: from + (to - from) * t, behavior: 'instant' });
        if (t < 1) { auto = requestAnimationFrame(step); return; }
        auto = 0;
        // au clavier, on continue directement sur le choix du jour
        if (byKeyboard) {
          const next = $('input[name="qday"]:checked', board) || $('a[href], button', board);
          if (next) next.focus({ preventScroll: true });
        }
      };
      auto = requestAnimationFrame(step);
    };
    ['wheel', 'touchstart', 'keydown'].forEach(type => window.addEventListener(type, stopAuto, { passive: true }));
    stage.addEventListener('click', e => {
      if (!doorOn || hero.classList.contains('is-open')) return;
      if (e.target.closest('a, input, label, button:not(.door__cue)')) return;
      openDoor(e.detail === 0);
    });
  }

  /* ---------- Ordinateur : l'arcade ----------
     L'arche survolée (ou atteinte au clavier) reste ouverte. Sans souris dessus, elles
     s'ouvrent l'une après l'autre, tant que l'ouverture est à l'écran. Un clic mène au coin. */
  const arcade = hero && $('.arcade', hero);
  if (arcade) {
    const arches = $$('.arch', arcade);
    const shown = () => arches.filter(a => a.getClientRects().length);
    const setOn = arch => arches.forEach(a => a.classList.toggle('is-on', a === arch));
    arches.forEach(arch => {
      arch.addEventListener('mouseenter', () => setOn(arch));
      arch.addEventListener('focusin', () => setOn(arch));
    });
    if (!reduceMotion) {
      setInterval(() => {
        const list = shown();
        if (!list.length || document.hidden || arcade.matches(':hover, :focus-within')) return;
        if (window.scrollY > hero.offsetHeight * .6) return;
        const now = list.findIndex(a => a.classList.contains('is-on'));
        setOn(list[(now + 1) % list.length]);
      }, 5200);
    }
    // le coin choisi arrive en tête du carrousel
    arcade.addEventListener('click', e => {
      const link = e.target.closest('a[data-coin]');
      const rail = $('[data-coins]');
      if (!link || !rail) return;
      const cards = $$('.coin', rail);
      const card = cards[Number(link.dataset.coin)];
      if (card) rail.scrollTo({ left: card.offsetLeft - cards[0].offsetLeft, behavior: 'instant' });
    });
  }

  /* ---------- Les coins : carrousel, compteur et flèches ---------- */
  const coins = $('.coins');
  const track = $('[data-coins]');
  if (coins && track) {
    const cards = $$('.coin', track);
    const now = $('[data-coins-now]', coins);
    const bar = $('[data-coins-bar]', coins);
    const [prevBtn, nextBtn] = $$('[data-coins-step]', coins);
    const step = () => (cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth);
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const atEnd = track.scrollLeft >= max - 2;
      const i = atEnd ? cards.length - 1 : Math.min(cards.length - 1, Math.round(track.scrollLeft / step()));
      now.textContent = i + 1;
      bar.style.setProperty('--p', ((i + 1) / cards.length).toFixed(3));
      prevBtn.disabled = track.scrollLeft <= 2;
      nextBtn.disabled = atEnd;
    };
    let frame = 0;
    track.addEventListener('scroll', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    [prevBtn, nextBtn].forEach(btn => btn.addEventListener('click', () => {
      track.scrollBy({ left: Number(btn.dataset.coinsStep) * step(), behavior: reduceMotion ? 'auto' : 'smooth' });
    }));
    coins.classList.add('is-ready');
    update();
  }

  /* ---------- Onglets de la carte : la pastille sombre glisse vers l'onglet choisi ---------- */
  const tabs = $$('[role="tab"]');
  const tablist = $('[role="tablist"]');
  let ink = null;
  if (tablist) {
    ink = document.createElement('span');
    ink.className = 'tabs__ink';
    ink.setAttribute('aria-hidden', 'true');
    tablist.prepend(ink);
    tablist.classList.add('has-ink');
  }
  const moveInk = tab => {
    if (!ink || !tab) return;
    ink.style.setProperty('--x', `${tab.offsetLeft}px`);
    ink.style.setProperty('--w', `${tab.offsetWidth}px`);
  };
  const selectTab = (tab, focus) => {
    tabs.forEach(t => {
      const selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
    });
    moveInk(tab);
    if (focus) tab.focus();
  };
  const placeInk = () => moveInk(tabs.find(t => t.getAttribute('aria-selected') === 'true'));
  placeInk();
  if (document.fonts) document.fonts.ready.then(placeInk);
  window.addEventListener('resize', placeInk);
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab, false));
    tab.addEventListener('keydown', e => {
      const moves = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i };
      if (!(e.key in moves)) return;
      e.preventDefault();
      selectTab(tabs[(i + moves[e.key] + tabs.length) % tabs.length], true);
    });
  });

  /* ---------- Plan de marche : tracé quand il entre à l'écran ---------- */
  const map = $('[data-map]');
  if (map) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        if (entries.some(en => en.isIntersecting)) { map.classList.add('is-drawn'); io.disconnect(); }
      }, { threshold: .35 });
      io.observe(map);
    } else {
      map.classList.add('is-drawn');
    }
  }

  /* ---------- Réservation → message WhatsApp ---------- */
  const form = $('[data-booking]');
  if (form) {
    const f = {
      name: $('#b-name'), date: $('#b-date'), time: $('#b-time'),
      guests: $('#b-guests'), occasion: $('#b-occasion'), message: $('#b-msg')
    };
    const errorBox = $('[data-error]', form);
    const done = $('[data-done]', form);
    const doneLink = $('[data-done-link]', form);

    const firstBookableDay = () => {
      const now = marrakechNow();
      let iso = now.iso;
      const lastToday = CONFIG.lastSlot - CONFIG.leadTime;
      if (!isOpenDay(now.day) || now.minutes > lastToday) iso = addDays(iso, 1);
      while (!isOpenDay(dayOf(iso))) iso = addDays(iso, 1);
      return iso;
    };

    const buildSlots = () => {
      const previous = f.time.value;
      const now = marrakechNow();
      const isToday = f.date.value === now.iso;
      const earliest = isToday ? now.minutes + CONFIG.leadTime : 0;
      f.time.innerHTML = '';
      let count = 0;
      for (let m = CONFIG.firstSlot; m <= CONFIG.lastSlot; m += CONFIG.slotStep) {
        if (m < earliest) continue;
        const value = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
        f.time.add(new Option(formatTime(m), value));
        count++;
      }
      if (!count) {
        const none = new Option(T.noSlot, '');
        none.disabled = true; none.selected = true;
        f.time.add(none);
        return;
      }
      const values = Array.from(f.time.options).map(o => o.value);
      f.time.value = values.includes(previous) ? previous : (values.includes('20:00') ? '20:00' : values[0]);
    };

    let days = null;
    const showError = (message, field) => {
      errorBox.textContent = message;
      errorBox.hidden = false;
      if (field) {
        field.setAttribute('aria-invalid', 'true');
        // la date se choisit dans les pastilles tant que le calendrier est replié
        const target = field === f.date && f.date.hidden && days ? $('input:checked', days) : field;
        if (target) target.focus();
      }
    };
    const clearErrors = () => {
      errorBox.hidden = true;
      errorBox.textContent = '';
      Object.values(f).forEach(el => el.removeAttribute('aria-invalid'));
    };

    const today = marrakechNow().iso;
    f.date.min = today;
    f.date.max = addDays(today, 180);
    f.date.value = firstBookableDay();
    buildSlots();

    const onDateChange = () => {
      clearErrors();
      if (f.date.value && !isOpenDay(dayOf(f.date.value))) {
        showError(T.errMonday, null);
        f.date.setAttribute('aria-invalid', 'true');
      }
      buildSlots();
    };

    /* Les deux semaines à venir en pastilles (lundi barré). « Autre date » déplie le
       calendrier du téléphone. Le champ date reste la valeur envoyée. */
    days = document.createElement('div');
    days.className = 'days';
    days.setAttribute('role', 'radiogroup');
    days.setAttribute('aria-labelledby', 'b-date-label');
    const fmtDow = new Intl.DateTimeFormat(T.locale, { timeZone: 'UTC', weekday: 'short' });
    const fmtMon = new Intl.DateTimeFormat(T.locale, { timeZone: 'UTC', month: 'short' });
    const tooLateToday = marrakechNow().minutes > CONFIG.lastSlot - CONFIG.leadTime;
    const chip = (value, inner, extraClass, disabled, label) => {
      const wrap = document.createElement('label');
      wrap.className = `day ${extraClass}`.trim();
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'day-pick';
      input.value = value;
      input.disabled = disabled;
      if (label) input.setAttribute('aria-label', label);
      wrap.append(input);
      wrap.insertAdjacentHTML('beforeend', inner);
      days.append(wrap);
      return input;
    };
    for (let i = 0; i < 14; i++) {
      const iso = addDays(today, i);
      const date = isoToDate(iso);
      const closed = !isOpenDay(dayOf(iso));
      const off = closed || (i === 0 && tooLateToday);
      const dow = i === 0 ? T.todayShort : fmtDow.format(date).replace('.', '');
      const below = closed ? T.closedShort : fmtMon.format(date).replace('.', '');
      chip(iso,
        `<span class="day__dow">${dow}</span><span class="day__num">${date.getUTCDate()}</span><span class="day__mon">${below}</span>`,
        off ? 'is-closed' : '', off,
        closed ? `${formatDate(iso)}, ${T.closedShort}` : formatDate(iso));
    }
    const other = chip('other', `<span class="day__other">${T.otherDate}</span>`, 'day--other', false, null);
    const picks = $$('input', days);
    const paintChips = () => picks.forEach(r => r.parentElement.classList.toggle('is-on', r.checked));
    const syncChips = () => {
      const match = picks.find(r => r.value === f.date.value && !r.disabled);
      (match || other).checked = true;
      f.date.hidden = Boolean(match);
      paintChips();
    };
    f.date.before(days);
    syncChips();

    days.addEventListener('change', e => {
      if (e.target === other) {
        f.date.hidden = false;
        paintChips();
        f.date.focus();
        try { f.date.showPicker(); } catch (err) { /* le champ reste ouvert à la saisie */ }
        return;
      }
      f.date.value = e.target.value;
      paintChips();
      f.date.hidden = true;
      onDateChange();
    });
    days.addEventListener('focusin', e => e.target.parentElement.classList.toggle('is-focus', e.target.matches(':focus-visible')));
    days.addEventListener('focusout', e => e.target.parentElement.classList.remove('is-focus'));

    f.date.addEventListener('change', () => {
      if (f.date.value) {
        syncChips();
        // la date choisie est dans les pastilles : le calendrier se replie, le focus va sur la pastille
        if (f.date.hidden) $('input:checked', days).focus({ preventScroll: true });
      }
      onDateChange();
    });

    const clampGuests = v => Math.min(CONFIG.maxGuests, Math.max(1, Math.round(Number(v) || 1)));
    $$('[data-step]', form).forEach(btn => btn.addEventListener('click', () => {
      f.guests.value = clampGuests(Number(f.guests.value) + Number(btn.dataset.step));
    }));
    f.guests.addEventListener('blur', () => { f.guests.value = clampGuests(f.guests.value); });

    form.addEventListener('input', e => {
      if (e.target !== f.date && e.target.getAttribute('aria-invalid')) {
        e.target.removeAttribute('aria-invalid');
        if (!form.querySelector('[aria-invalid="true"]')) errorBox.hidden = true;
      }
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      clearErrors();
      const name = f.name.value.trim();
      const date = f.date.value;
      const guests = Number(f.guests.value);
      const now = marrakechNow();

      if (name.length < 2) return showError(T.errName, f.name);
      if (!date) return showError(T.errDate, f.date);
      if (date < now.iso) return showError(T.errPast, f.date);
      if (!isOpenDay(dayOf(date))) return showError(T.errMonday, f.date);
      if (!f.time.value) return showError(T.errNoSlot, f.date);
      if (!Number.isInteger(guests) || guests < 1 || guests > CONFIG.maxGuests) {
        return showError(T.errGuests(CONFIG.maxGuests), f.guests);
      }

      const [hh, mm] = f.time.value.split(':').map(Number);
      const L = T.labels, line = (label, value) => `${label}${T.sep}${value}`;
      const lines = [
        T.hello,
        '',
        line(L.name, name),
        line(L.date, formatDate(date)),
        line(L.time, formatTime(hh * 60 + mm)),
        line(L.guests, guests)
      ];
      if (f.occasion.value) lines.push(line(L.occasion, f.occasion.value));
      if (f.message.value.trim()) lines.push(line(L.message, f.message.value.trim()));
      lines.push('', T.thanks);

      const url = waUrl(CONFIG.whatsapp, lines.join('\n'));
      doneLink.href = url;
      // Si la fenêtre est bloquée (bloqueur, page intégrée), on propose le lien à la place.
      let win = null;
      try { win = window.open(url, '_blank'); } catch (err) { win = null; }
      if (win) win.opener = null;
      const state = win ? T.doneOpened : T.doneBlocked;
      $('[data-done-title]', form).textContent = state.title;
      $('[data-done-text]', form).textContent = state.text;
      doneLink.textContent = state.link;
      done.hidden = false;
      done.focus();
    });

    $('[data-edit]', form).addEventListener('click', () => {
      done.hidden = true;
      f.name.focus();
    });
  }

  /* ---------- Année du pied de page ---------- */
  const year = $('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
