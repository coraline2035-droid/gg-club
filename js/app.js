/**
 * ДЖЫДЖЫ (GG) — main application logic
 * =====================================
 * Handles:
 * - localStorage state (PCs, bookings, news, session)
 * - Rendering of the club map, prices, news
 * - Booking modal + form submission
 * - Admin login + admin panel (bookings / PCs / news)
 *
 * Admin demo credentials:
 *   login:    admin
 *   password: gg2026
 */

(() => {
  'use strict';

  const DATA = window.GG_DATA;
  const STORAGE_KEY = DATA.STORAGE_KEY;

  // ---------- Utilities ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const uid = (prefix = 'id') => prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);

  const escapeHTML = (str) => String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  const todayISO = () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const formatDate = (iso) => {
    if (!iso) return '—';
    const parts = String(iso).split('-');
    if (parts.length !== 3) return escapeHTML(iso);
    const [y, m, d] = parts;
    return `${d}.${m}.${y}`;
  };

  const formatDateLong = (iso) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return formatDate(iso);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const normalizePhone = (phone) => String(phone || '').replace(/[^\d+]/g, '');

  const isValidPhone = (phone) => {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length >= 9;
  };

  const getZone = (zoneId) => DATA.ZONES[zoneId] || { name: zoneId, color: '#7CFF6B', description: '' };

  const getPCLabel = (pc) => `ПК №${pc.id}`;
  const getZoneLabel = (zoneId) => getZone(zoneId).name;

  const statusLabel = (status) => (DATA.PC_STATUS[status] && DATA.PC_STATUS[status].label) || status;
  const statusShort = (status) => (DATA.PC_STATUS[status] && DATA.PC_STATUS[status].short) || status;

  function toast(message, type = 'success') {
    const wrap = $('#toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3800);
  }

  // ---------- State ----------
  function getDefaultState() {
    return {
      pcs: clone(DATA.defaultPCs),
      bookings: clone(DATA.defaultBookings),
      news: clone(DATA.defaultNews),
      prices: clone(DATA.defaultPrices),
      adminLoggedIn: false
    };
  }

  function isValidPrices(prices) {
    return prices && typeof prices === 'object' && !Array.isArray(prices)
      && prices.weekday && Array.isArray(prices.weekday.rows)
      && prices.weekend && Array.isArray(prices.weekend.rows)
      && Array.isArray(prices.columns);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = getDefaultState();
        saveState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      // Merge with defaults defensively (in case structure changes)
      const fresh = getDefaultState();
      const merged = {
        ...fresh,
        ...parsed,
        pcs: Array.isArray(parsed.pcs) && parsed.pcs.length ? parsed.pcs : fresh.pcs,
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : fresh.bookings,
        news: Array.isArray(parsed.news) ? parsed.news : fresh.news,
        prices: Array.isArray(parsed.prices) && parsed.prices.length ? parsed.prices : fresh.prices,
        adminLoggedIn: !!parsed.adminLoggedIn
      };
      // Ensure any new PCs from defaults exist (future-proof)
      const knownIds = new Set(merged.pcs.map(p => p.id));
      fresh.pcs.forEach(p => { if (!knownIds.has(p.id)) merged.pcs.push(p); });
      return merged;
    } catch (e) {
      console.warn('Failed to load state, resetting.', e);
      const fresh = getDefaultState();
      saveState(fresh);
      return fresh;
    }
  }

  let state = loadState();

  function saveState(nextState = state) {
    const payload = nextState || getDefaultState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  function getPC(id) {
    return state.pcs.find(p => Number(p.id) === Number(id));
  }

  function upsertPC(id, patch) {
    const pc = getPC(id);
    if (!pc) return;
    Object.assign(pc, patch);
    saveState();
    renderAllPCViews();
  }

  function getBooking(id) {
    return state.bookings.find(b => b.id === id);
  }

  function addBooking(booking) {
    state.bookings.unshift(booking);
    saveState();
    renderBookings();
    updateBookingsBadge();
  }

  function updateBooking(id, patch) {
    const b = getBooking(id);
    if (!b) return;
    Object.assign(b, patch);
    saveState();
    renderBookings();
    updateBookingsBadge();
  }

  function deleteBooking(id) {
    state.bookings = state.bookings.filter(b => b.id !== id);
    saveState();
    renderBookings();
    updateBookingsBadge();
  }

  function addNews(item) {
    state.news.unshift(item);
    saveState();
    renderNews();
    renderAdminNews();
  }

  function deleteNews(id) {
    state.news = state.news.filter(n => n.id !== id);
    saveState();
    renderNews();
    renderAdminNews();
  }

  // ---------- Rendering: Map ----------
  function buildPcIcon() {
    // Simple monitor icon (inline SVG) to match the scheme vibe
    return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="1.5"></rect>
        <path d="M8 20h8"></path>
        <path d="M12 16v4"></path>
      </svg>
    `;
  }

  function renderMap() {
    const seats = $$('.pc-seat[data-pc]');
    seats.forEach(seat => {
      const id = Number(seat.dataset.pc);
      const pc = getPC(id);
      if (!pc) return;

      const status = pc.status || 'free';
      const statusInfo = DATA.PC_STATUS[status] || DATA.PC_STATUS.free;
      const note = (status === 'busy' && pc.note) ? pc.note : '';

      seat.className = `pc-seat status-${status}${seat.classList.contains('pc-seat-console') ? ' pc-seat-console' : ''}`;
      seat.dataset.pc = String(id);
      seat.dataset.status = status;
      seat.setAttribute('aria-label', `${getZoneLabel(pc.zone)}, ПК ${pc.id}, ${statusInfo.label}${note ? ', время ' + note : ''}`);
      seat.setAttribute('title', status === 'off'
        ? `ПК №${id} — недоступен`
        : (status === 'busy'
          ? `ПК №${id} — занят${note ? ' (' + note + ')' : ''}. Можно оставить заявку.`
          : `ПК №${id} — свободен. Нажмите, чтобы забронировать.`));

      seat.innerHTML = `
        <span class="pc-status-badge">${escapeHTML(statusInfo.label)}</span>
        <span class="pc-icon">${buildPcIcon()}</span>
        <span class="pc-number">${id}</span>
        <span class="pc-time">${escapeHTML(note)}</span>
      `;
    });

    renderLiveStats();
  }

  function renderLiveStats() {
    const free = state.pcs.filter(p => p.status === 'free').length;
    const busy = state.pcs.filter(p => p.status === 'busy').length;
    const off  = state.pcs.filter(p => p.status === 'off').length;

    const statFree = $('#statFree');
    const statBusy = $('#statBusy');
    const statOff = $('#statOff');
    const heroFree = $('#heroFreeCount');
    if (statFree) statFree.textContent = String(free);
    if (statBusy) statBusy.textContent = String(busy);
    if (statOff) statOff.textContent = String(off);
    if (heroFree) heroFree.textContent = String(free);
  }

  // ---------- Rendering: Prices ----------
  function renderPrices() {
    const container = $('#pricingTables') || $('#pricingGrid');
    if (!container) return;
    const prices = isValidPrices(state.prices) ? state.prices : DATA.defaultPrices;
    const currency = prices.currency || 'р.';

    const renderTable = (section, modifier) => {
      const rows = (section.rows || []).map(row => {
        const cells = (row.values || []).map(v => {
          const isDash = v === '—' || v === '-' || v === '' || v === null || v === undefined;
          if (isDash) return '<td class="price-td price-td-empty">—</td>';
          return `<td class="price-td"><span class="price-amount">${escapeHTML(v)}</span> <span class="price-currency">${escapeHTML(currency)}</span></td>`;
        }).join('');
        return `<tr><th class="price-th-time" scope="row">${escapeHTML(row.time)}</th>${cells}</tr>`;
      }).join('');

      const head = (prices.columns || []).map((col, idx) => {
        const cls = idx === 0 ? 'price-th price-th-corner' : 'price-th';
        return `<th class="${cls}" scope="col">${escapeHTML(col)}</th>`;
      }).join('');

      return `
        <div class="price-table-block ${modifier}">
          <div class="price-table-head">
            <h3 class="price-table-title">${escapeHTML(section.title || '')}</h3>
            <span class="price-table-currency">BYN </span>
          </div>
          <div class="price-table-scroll">
            <table class="price-table">
              <thead><tr>${head}</tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    };

    container.innerHTML = [
      renderTable(prices.weekday || { title: '', rows: [] }, 'is-weekday'),
      renderTable(prices.weekend || { title: '', rows: [] }, 'is-weekend')
    ].join('');
  }

  function formatPrice(value) {
    if (value === null || value === undefined || value === '') return '-';
    const num = Number(value);
    if (Number.isNaN(num)) return escapeHTML(value);
    const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.00$/, '').replace(/0$/, '');
    return `${formatted} <span>BYN</span>`;
  }

  // ---------- Rendering: News ----------
  function getCategoryTagClass(category) {
    const map = {
      'Акция': 'tag-promo',
      'Розыгрыш': 'tag-giveaway',
      'Обновление': 'tag-update'
    };
    return map[category] || 'tag-update';
  }

  function renderNews() {
    const grid = $('#newsGrid');
    const items = [...state.news].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state show" style="grid-column:1/-1;">
          Пока новостей нет. Загляните позже — скоро здесь появятся акции и события клуба.
        </div>
      `;
      return;
    }

    grid.innerHTML = items.map(item => `
      <article class="news-card">
        <div class="news-card-top">
          <span class="news-tag ${getCategoryTagClass(item.category)}">${escapeHTML(item.category || 'Новость')}</span>
          <time class="news-date" datetime="${escapeHTML(item.date || '')}">${escapeHTML(formatDateLong(item.date))}</time>
        </div>
        <h3 class="news-title">${escapeHTML(item.title || '')}</h3>
        <p class="news-text">${escapeHTML(item.text || '')}</p>
        <div class="news-footer">
          <svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 10c0 7-9 12-9 12S3 17 3 10a9 9 0 0 1 18 0Z"/><circle cx="12" cy="10" r="3"/></svg>
          <span>ДжыДжы · Берёза</span>
        </div>
      </article>
    `).join('');
  }
  // ---------- Booking Modal ----------
  const bookingModal = $('#bookingModal');
  const loginModal = $('#loginModal');
  const adminModal = $('#adminModal');

  function openModal(modal) {
    // close others
    [bookingModal, loginModal, adminModal].forEach(m => {
      if (m !== modal) m.classList.remove('is-open');
    });
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeModal(modal) {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    // if no other modals open
    if (![bookingModal, loginModal, adminModal].some(m => m.classList.contains('is-open'))) {
      document.body.classList.remove('modal-open');
    }
    clearSelectedSeats();
  }

  function closeAllModals() {
    [bookingModal, loginModal, adminModal].forEach(m => {
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('modal-open');
    clearSelectedSeats();
  }

  function clearSelectedSeats() {
    $$('.pc-seat.is-selected').forEach(el => el.classList.remove('is-selected'));
  }

  function openBookingModal(pcId) {
    const pc = getPC(pcId);
    if (!pc) return;

    if (pc.status === 'off') {
      toast('Этот ПК сейчас недоступен для бронирования. Выберите другое место.', 'warn');
      return;
    }

    clearSelectedSeats();
    const seatEl = $(`.pc-seat[data-pc="${CSS.escape(String(pcId))}"]`);
    if (seatEl) seatEl.classList.add('is-selected');

    $('#bookingPcId').value = String(pc.id);
    $('#bookingModalTitle').textContent = `Бронирование ПК №${pc.id}`;
    const zone = getZone(pc.zone);
    const statusNote = pc.status === 'busy'
      ? 'Сейчас место отмечено как занятое, но вы можете оставить заявку на другое время.'
      : 'Место свободно — отправьте заявку, и мы перезвоним для подтверждения.';
    $('#bookingModalSub').textContent = `Зал ${zone.name} · ${statusNote}`;

    // Defaults
    const dateInput = $('#bookingDate');
    const timeInput = $('#bookingTime');
    if (!dateInput.value) dateInput.value = todayISO();
    if (!timeInput.value) {
      const now = new Date();
      now.setMinutes(0, 0, 0);
      now.setHours(now.getHours() + 1);
      const pad = (n) => String(n).padStart(2, '0');
      timeInput.value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    }

    $('#bookingError').classList.remove('show');
    $('#bookingError').textContent = '';

    openModal(bookingModal);
    // Focus name/phone on mobile can be annoying; focus date instead
    setTimeout(() => dateInput.focus({ preventScroll: true }), 50);
  }

  function closeBookingModal() {
    closeModal(bookingModal);
  }

  function handleBookingSubmit(e) {
    e.preventDefault();
    const pcId = Number($('#bookingPcId').value);
    const pc = getPC(pcId);
    const date = $('#bookingDate').value;
    const time = $('#bookingTime').value;
    const duration = $('#bookingDuration').value;
    const name = $('#bookingName').value.trim();
    const phone = $('#bookingPhone').value.trim();
    const errorEl = $('#bookingError');

    const showError = (msg) => {
      errorEl.textContent = msg;
      errorEl.classList.add('show');
    };

    errorEl.classList.remove('show');
    errorEl.textContent = '';

    if (!pc) return showError('Не удалось определить выбранный ПК. Попробуйте ещё раз.');
    if (pc.status === 'off') return showError('Этот ПК сейчас недоступен для бронирования.');
    if (!date) return showError('Укажите дату бронирования.');
    if (!time) return showError('Укажите время начала.');
    if (!name || name.length < 2) return showError('Укажите ваше имя (минимум 2 символа).');
    if (!phone) return showError('Укажите номер телефона — администратор перезвонит для подтверждения.');
    if (!isValidPhone(phone)) return showError('Похоже, номер телефона указан некорректно. Проверьте формат.');

    const booking = {
      id: uid('b'),
      createdAt: new Date().toISOString(),
      pcId: pc.id,
      zone: pc.zone,
      date,
      time,
      duration,
      name,
      phone,
      status: 'pending' // pending | confirmed | cancelled
    };

    addBooking(booking);

    // Reset form (keep date/time convenience? better reset name/phone maybe not necessary)
    $('#bookingForm').reset();
    $('#bookingPcId').value = '';
    closeBookingModal();

    toast('Заявка отправлена! Администратор перезвонит для подтверждения бронирования.', 'success');
  }

  // ---------- Login / Admin ----------
  function isAdmin() {
    return !!state.adminLoggedIn;
  }

  function setAdminLoggedIn(value) {
    state.adminLoggedIn = !!value;
    saveState();
    syncAdminUI();
  }

  function syncAdminUI() {
    const triggerText = $('#adminTriggerText');
    const trigger = $('#adminTrigger');
    if (isAdmin()) {
      triggerText.textContent = 'Панель админа';
      trigger.classList.add('is-auth');
      trigger.title = 'Открыть панель администратора';
    } else {
      triggerText.textContent = 'Войти как админ';
      trigger.classList.remove('is-auth');
      trigger.title = '';
    }
  }

  function openLoginModal() {
    $('#loginError').classList.remove('show');
    $('#loginError').textContent = '';
    $('#loginForm').reset();
    openModal(loginModal);
    setTimeout(() => $('#loginUsername').focus({ preventScroll: true }), 50);
  }

  function closeLoginModal() {
    closeModal(loginModal);
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    const username = $('#loginUsername').value.trim();
    const password = $('#loginPassword').value;
    const err = $('#loginError');

    if (username === DATA.ADMIN_LOGIN && password === DATA.ADMIN_PASS) {
      setAdminLoggedIn(true);
      closeLoginModal();
      openAdminModal();
      toast('Вход выполнен. Добро пожаловать в панель администратора.', 'success');
    } else {
      err.textContent = 'Неверный логин или пароль. Проверьте данные и попробуйте снова.';
      err.classList.add('show');
    }
  }

  function logoutAdmin() {
    setAdminLoggedIn(false);
    closeAllModals();
    toast('Вы вышли из панели администратора.', 'info');
  }

  function openAdminModal() {
    if (!isAdmin()) {
      openLoginModal();
      return;
    }
    renderAdminAll();
    openModal(adminModal);
  }

  function closeAdminModal() {
    closeModal(adminModal);
  }
  // ---------- Admin: Tabs ----------
  function initAdminTabs() {
    const tabs = $$('.admin-tab[data-tab]');
    tabs.forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        switchAdminTab(tab);
      });
    });
  }

  function switchAdminTab(tabName) {
    $$('.admin-tab[data-tab]').forEach(btn => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
    $$('.admin-panel').forEach(panel => {
      const active = panel.id === `adminTab${capitalize(tabName)}`;
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });
  }

  function capitalize(s) {
    return String(s || '').charAt(0).toUpperCase() + String(s).slice(1);
  }

  // ---------- Admin: Bookings ----------
  function getBookingStatusInfo(status) {
    const map = {
      pending:   { label: 'Ожидает подтверждения', pill: 'pending' },
      confirmed: { label: 'Подтверждено',          pill: 'confirmed' },
      cancelled: { label: 'Отклонено',             pill: 'cancelled' }
    };
    return map[status] || { label: status, pill: 'pending' };
  }

  function formatDuration(duration) {
    if (duration === 'night') return 'Ночь';
    const n = Number(duration);
    if (!n) return String(duration || '—');
    if (n === 1) return '1 час';
    if (n >= 2 && n <= 4) return `${n} часа`;
    return `${n} часов`;
  }

  function renderBookings() {
    const tbody = $('#bookingsTableBody');
    const empty = $('#bookingsEmpty');
    const filter = ($('#bookingFilter') && $('#bookingFilter').value) || 'all';

    let items = [...state.bookings].sort((a, b) => {
      // pending first, then by date/time desc
      const rank = { pending: 0, confirmed: 1, cancelled: 2 };
      const ra = rank[a.status] ?? 9;
      const rb = rank[b.status] ?? 9;
      if (ra !== rb) return ra - rb;
      const da = `${a.date || ''}T${a.time || ''}`;
      const db = `${b.date || ''}T${b.time || ''}`;
      return db.localeCompare(da);
    });

    if (filter !== 'all') {
      items = items.filter(b => b.status === filter);
    }

    if (!items.length) {
      tbody.innerHTML = '';
      empty.classList.add('show');
      return;
    }

    empty.classList.remove('show');
    tbody.innerHTML = items.map(b => {
      const pc = getPC(b.pcId);
      const zone = getZone(b.zone || (pc && pc.zone));
      const st = getBookingStatusInfo(b.status);
      const canConfirm = b.status === 'pending';
      const canReject = b.status === 'pending';
      const canDelete = b.status !== 'pending' || true; // allow delete always
      const phoneHref = 'tel:' + normalizePhone(b.phone);
      return `
        <tr data-booking-id="${escapeHTML(b.id)}">
          <td>
            <div class="td-strong">${escapeHTML(formatDate(b.date))}</div>
            <div class="td-muted">Создано: ${escapeHTML(formatDate((b.createdAt || '').slice(0,10)))}</div>
          </td>
          <td>
            <div class="td-strong">${escapeHTML(b.name || '—')}</div>
          </td>
          <td>
            <a class="contact-link" href="${escapeHTML(phoneHref)}">${escapeHTML(b.phone || '—')}</a>
          </td>
          <td>
            <div class="td-strong">${escapeHTML(zone.name)} · ПК №${escapeHTML(String(b.pcId))}</div>
            <div class="td-muted">${escapeHTML(zone.description || '')}</div>
          </td>
          <td>
            <div class="td-strong">${escapeHTML(b.time || '—')}</div>
            <div class="td-muted">${escapeHTML(formatDuration(b.duration))}</div>
          </td>
          <td>
            <span class="status-pill ${st.pill}">${escapeHTML(st.label)}</span>
          </td>
          <td>
            <div class="table-actions">
              <button class="action-btn action-btn-confirm" data-action="confirm-booking" data-id="${escapeHTML(b.id)}" ${canConfirm ? '' : 'disabled'}>Подтвердить</button>
              <button class="action-btn action-btn-reject" data-action="reject-booking" data-id="${escapeHTML(b.id)}" ${canReject ? '' : 'disabled'}>Отклонить</button>
              <button class="action-btn action-btn-neutral" data-action="delete-booking" data-id="${escapeHTML(b.id)}">Удалить</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function updateBookingsBadge() {
    const pending = state.bookings.filter(b => b.status === 'pending').length;
    const badge = $('#bookingsBadge');
    badge.textContent = String(pending);
    badge.classList.toggle('is-empty', pending === 0);
  }

  function confirmBooking(id) {
    const booking = getBooking(id);
    if (!booking) return;

    updateBooking(id, { status: 'confirmed' });

    // Mark PC as busy with the booked time
    const pc = getPC(booking.pcId);
    if (pc) {
      upsertPC(pc.id, { status: 'busy', note: booking.time || '' });
    }

    toast(`Бронь ПК №${booking.pcId} подтверждена. Место отмечено как занятое.`, 'success');
  }

  function rejectBooking(id) {
    const booking = getBooking(id);
    if (!booking) return;
    updateBooking(id, { status: 'cancelled' });
    toast('Заявка отклонена.', 'info');
  }

  function removeBooking(id) {
    const booking = getBooking(id);
    if (!booking) return;
    const ok = window.confirm(`Удалить заявку от ${booking.name || 'клиента'} (ПК №${booking.pcId}, ${formatDate(booking.date)} ${booking.time || ''})?`);
    if (!ok) return;
    deleteBooking(id);
    toast('Заявка удалена.', 'info');
  }

  // ---------- Admin: PC management ----------
  function renderAdminPCs() {
    const wrap = $('#adminPcGroups');
    const summary = $('#adminPcSummary');

    const free = state.pcs.filter(p => p.status === 'free').length;
    const busy = state.pcs.filter(p => p.status === 'busy').length;
    const off = state.pcs.filter(p => p.status === 'off').length;
    summary.textContent = `Свободно: ${free} · Занято: ${busy} · Недоступно: ${off}`;

    // Group by zone in display order
    const zoneOrder = ['demo', 'main', 'squad', 'vip', 'ps'];
    const groups = zoneOrder.map(zoneId => {
      const zone = getZone(zoneId);
      const pcs = state.pcs
        .filter(p => p.zone === zoneId)
        .sort((a, b) => a.id - b.id);
      return { zoneId, zone, pcs };
    }).filter(g => g.pcs.length);

    wrap.innerHTML = groups.map(group => {
      const { zoneId, zone, pcs } = group;
      return `
        <section class="admin-pc-group" style="--zone-color:${escapeHTML(zone.color)}">
          <div class="admin-pc-group-head">
            <div class="admin-pc-group-title">
              <span class="zone-dot"></span>
              <span>${escapeHTML(zone.name)}</span>
            </div>
            <span class="admin-pc-group-meta">${pcs.length} мест(а)</span>
          </div>
          <div class="admin-pc-list">
            ${pcs.map(pc => renderAdminPcItem(pc)).join('')}
          </div>
        </section>
      `;
    }).join('');
  }

  function renderAdminPcItem(pc) {
    const current = pc.status || 'free';
    const labels = { free: 'Свободен', busy: 'Занят', off: 'Недоступен' };
    const cls = { free: 'is-free', busy: 'is-busy', off: 'is-off' };
    const note = pc.note ? `Время: ${escapeHTML(pc.note)}` : '';
    return `
      <div class="admin-pc-item" data-admin-pc="${pc.id}">
        <div class="admin-pc-item-top">
          <span class="admin-pc-name">ПК №${pc.id}</span>
          <span class="admin-pc-current ${cls[current] || ''}">${labels[current] || current}</span>
        </div>
        <span class="admin-pc-time">${note}</span>
        <div class="admin-pc-actions">
          <button type="button" class="status-btn ${current === 'free' ? 'active' : ''}" data-set-status="free" data-id="${pc.id}">Свободен</button>
          <button type="button" class="status-btn ${current === 'busy' ? 'active' : ''}" data-set-status="busy" data-id="${pc.id}">Занят</button>
          <button type="button" class="status-btn ${current === 'off' ? 'active' : ''}" data-set-status="off" data-id="${pc.id}">Недоступен</button>
        </div>
      </div>
    `;
  }

  function handleAdminPcStatusClick(target) {
    const btn = target.closest('[data-set-status]');
    if (!btn) return;
    const pcId = Number(btn.dataset.id);
    const newStatus = btn.dataset.setStatus;
    const pc = getPC(pcId);
    if (!pc || !newStatus) return;

    const patch = { status: newStatus };
    // When setting to busy manually, keep existing note or ask via prompt
    if (newStatus === 'busy') {
      const currentNote = pc.note || '';
      const nextNote = window.prompt(`ПК №${pc.id} — указать время/подпись (например 18:00). Оставьте пустым, если не нужно.`, currentNote);
      if (nextNote === null) return; // cancelled
      patch.note = nextNote.trim();
    } else {
      // free/off: clear note to avoid stale time
      patch.note = '';
    }

    upsertPC(pcId, patch);
    toast(`Статус ПК №${pcId} изменён: ${statusShort(newStatus).toLowerCase()}.`, 'success');
  }
  // ---------- Admin: News ----------
  function renderAdminNews() {
    const list = $('#adminNewsList');
    const empty = $('#adminNewsEmpty');
    const items = [...state.news].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!items.length) {
      list.innerHTML = '';
      empty.classList.add('show');
      return;
    }

    empty.classList.remove('show');
    list.innerHTML = items.map(item => `
      <article class="admin-news-item">
        <div class="admin-news-item-body">
          <div class="admin-news-item-meta">
            <span class="news-tag ${getCategoryTagClass(item.category)}">${escapeHTML(item.category || 'Новость')}</span>
            <span class="news-date">${escapeHTML(formatDate(item.date))}</span>
          </div>
          <h5 class="admin-news-item-title">${escapeHTML(item.title || '')}</h5>
          <p class="admin-news-item-text">${escapeHTML(item.text || '')}</p>
        </div>
        <button type="button" class="action-btn action-btn-reject" data-action="delete-news" data-id="${escapeHTML(item.id)}">Удалить</button>
      </article>
    `).join('');
  }

  function handleNewsSubmit(e) {
    e.preventDefault();
    const title = $('#newsTitle').value.trim();
    const category = $('#newsCategory').value;
    const date = $('#newsDate').value;
    const text = $('#newsText').value.trim();

    if (!title) { toast('Укажите заголовок новости.', 'warn'); return; }
    if (!date) { toast('Укажите дату новости.', 'warn'); return; }
    if (!text) { toast('Введите текст новости.', 'warn'); return; }

    addNews({
      id: uid('n'),
      title,
      category,
      date,
      text
    });

    $('#newsForm').reset();
    $('#newsDate').value = todayISO();
    toast('Новость опубликована на сайте.', 'success');
  }

  // ---------- Admin: render all ----------
  function renderAdminAll() {
    renderBookings();
    renderAdminPCs();
    renderAdminNews();
    updateBookingsBadge();
  }

  function renderAllPCViews() {
    renderMap();
    // If admin panel is open, refresh its PC list too
    if (adminModal.classList.contains('is-open')) {
      renderAdminPCs();
    }
  }

  // ---------- Events ----------
  function bindEvents() {
    // Header scroll
    const header = $('#siteHeader');
    const onScroll = () => {
      header.classList.toggle('scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Mobile nav
    const navToggle = $('#navToggle');
    const mainNav = $('#mainNav');
    navToggle.addEventListener('click', () => {
      const isOpen = header.classList.toggle('menu-open');
      navToggle.classList.toggle('is-open', isOpen);
      navToggle.setAttribute('aria-expanded', String(isOpen));
      navToggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
    });

    // Close mobile menu when clicking a nav link
    $$('.nav-link', mainNav).forEach(link => {
      link.addEventListener('click', () => {
        header.classList.remove('menu-open');
        navToggle.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.setAttribute('aria-label', 'Открыть меню');
      });
    });

    // Close mobile menu on outside click
    document.addEventListener('click', (e) => {
      if (!header.classList.contains('menu-open')) return;
      if (header.contains(e.target)) return;
      header.classList.remove('menu-open');
      navToggle.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });

    // Smooth-scroll offset for fixed header (native CSS handles most; this fixes hash on load)
    window.addEventListener('hashchange', syncScrollOffset);
    syncScrollOffset();

    // Map seat click (delegation)
    $('#clubMap').addEventListener('click', (e) => {
      const seat = e.target.closest('.pc-seat[data-pc]');
      if (!seat) return;
      const id = Number(seat.dataset.pc);
      openBookingModal(id);
    });

    // Booking modal
    $('#bookingClose').addEventListener('click', closeBookingModal);
    $('#bookingCancel').addEventListener('click', closeBookingModal);
    $('#bookingBackdrop').addEventListener('click', closeBookingModal);
    $('#bookingForm').addEventListener('submit', handleBookingSubmit);

    // Login modal
    $('#loginClose').addEventListener('click', closeLoginModal);
    $('#loginCancel').addEventListener('click', closeLoginModal);
    $('#loginBackdrop').addEventListener('click', closeLoginModal);
    $('#loginForm').addEventListener('submit', handleLoginSubmit);

    // Admin modal
    $('#adminClose').addEventListener('click', closeAdminModal);
    $('#adminBackdrop').addEventListener('click', closeAdminModal);
    $('#adminLogoutBtn').addEventListener('click', logoutAdmin);

    // Admin trigger
    $('#adminTrigger').addEventListener('click', () => {
      if (isAdmin()) openAdminModal();
      else openLoginModal();
    });

    // Admin tabs
    initAdminTabs();

    // Admin bookings actions (delegation)
    $('#bookingsTableBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === 'confirm-booking') confirmBooking(id);
      if (action === 'reject-booking') rejectBooking(id);
      if (action === 'delete-booking') removeBooking(id);
    });

    // Booking filter
    $('#bookingFilter').addEventListener('change', renderBookings);

    // Admin PC status actions (delegation)
    $('#adminPcGroups').addEventListener('click', (e) => {
      handleAdminPcStatusClick(e.target);
    });

    // Admin news form
    $('#newsForm').addEventListener('submit', handleNewsSubmit);
    $('#newsDate').value = todayISO();

    // Admin news delete (delegation)
    $('#adminNewsList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="delete-news"]');
      if (!btn) return;
      const id = btn.dataset.id;
      const item = state.news.find(n => n.id === id);
      const ok = window.confirm(`Удалить новость "${item ? item.title : ''}"?`);
      if (!ok) return;
      deleteNews(id);
      toast('Новость удалена.', 'info');
    });

    // Escape closes modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (bookingModal.classList.contains('is-open')) { closeBookingModal(); return; }
        if (loginModal.classList.contains('is-open')) { closeLoginModal(); return; }
        if (adminModal.classList.contains('is-open')) { closeAdminModal(); return; }
        // also close mobile menu
        if (header.classList.contains('menu-open')) {
          header.classList.remove('menu-open');
          navToggle.classList.remove('is-open');
          navToggle.setAttribute('aria-expanded', 'false');
        }
      }
    });

    // Prevent form submit on enter in some places? no need.
  }

  function syncScrollOffset() {
    // If loaded with hash, adjust for fixed header
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    setTimeout(() => {
      const headerH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 78;
      const top = target.getBoundingClientRect().top + window.scrollY - headerH - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 60);
  }

  // ---------- Active nav link on scroll ----------
  function initScrollSpy() {
    const sections = ['about', 'booking', 'pricing', 'news', 'contacts']
      .map(id => document.getElementById(id))
      .filter(Boolean);
    const links = $$('.nav-link[href^="#"]');

    const setActive = () => {
      const offset = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 78) + 120;
      let currentId = '';
      sections.forEach(sec => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= offset && rect.bottom > offset) currentId = sec.id;
      });
      links.forEach(link => {
        const href = link.getAttribute('href') || '';
        const id = href.startsWith('#') ? href.slice(1) : '';
        link.classList.toggle('active', id === currentId);
      });
    };

    window.addEventListener('scroll', setActive, { passive: true });
    setActive();
  }

  // ---------- Footer year ----------
  function setFooterYear() {
    const el = $('#footerYear');
    if (el) el.textContent = String(new Date().getFullYear());
  }

  // ---------- Defaults for booking date min ----------
  function initBookingDefaults() {
    const dateInput = $('#bookingDate');
    if (dateInput) {
      dateInput.min = todayISO();
      if (!dateInput.value) dateInput.value = todayISO();
    }
  }

  // ---------- Init ----------
  function init() {
    setFooterYear();
    syncAdminUI();
    renderMap();
    renderPrices();
    renderNews();
    initBookingDefaults();
    bindEvents();
    initScrollSpy();
    // Pre-render admin lists so badge is correct
    updateBookingsBadge();

    // Expose a tiny helper for debugging/reset (optional)
    window.GG_APP = {
      reset() {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
      },
      getState() { return clone(state); }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
