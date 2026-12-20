/**
 * ДжыДжы (GG) - initial data & constants
 * =======================================
 * This file contains default data that is copied into localStorage
 * on the first visit. Admin edits are saved in localStorage so the
 * static site works without a backend.
 *
 * Admin demo credentials (also shown in the UI):
 *   login:    admin
 *   password: gg2026
 */

window.GG_DATA = {
  STORAGE_KEY: 'gg_club_state_v1',
  ADMIN_LOGIN: 'admin',
  ADMIN_PASS: 'gg2026',

  /**
   * PC statuses:
   *   'free'  - свободен
   *   'busy'  - занят
   *   'off'   - недоступен
   */
  PC_STATUS: {
    free: { label: 'Свободен',   short: 'Свободно' },
    busy: { label: 'Занят',      short: 'Занят' },
    off:  { label: 'Недоступен', short: 'Недоступен' }
  },

  ZONES: {
    demo:  { id: 'demo',  name: 'DEMO',  color: '#4ecdc4', description: 'Стартовая зона для комфортной игры',    seats: 6 },
    main:  { id: 'main',  name: 'MAIN',  color: '#4a90e2', description: 'Основной зал для стабильного FPS',        seats: 10 },
    squad: { id: 'squad', name: 'SQUAD', color: '#a06bff', description: 'Зона для команды до 4 человек',           seats: 4 },
    vip:   { id: 'vip',   name: 'VIP',   color: '#d86bff', description: 'Приватная комната для вас и друга',       seats: 4 },
    ps:    { id: 'ps',    name: 'PS',    color: '#7CFF6B', description: 'PlayStation-зона для игры на диване',     seats: 1 }
  },

  /**
   * Initial PC layout (25 seats) - matches the provided scheme.
   * note: optional text shown on the card (e.g. time when busy)
   */
  defaultPCs: [
    // SQUAD (left top) - 4 PCs
    { id: 9,  zone: 'squad', status: 'free', note: '' },
    { id: 10, zone: 'squad', status: 'free', note: '' },
    { id: 8,  zone: 'squad', status: 'free', note: '' },
    { id: 7,  zone: 'squad', status: 'free', note: '' },

    // DEMO (left bottom) - 6 PCs
    { id: 5,  zone: 'demo',  status: 'busy', note: '14:00' },
    { id: 6,  zone: 'demo',  status: 'free', note: '' },
    { id: 4,  zone: 'demo',  status: 'free', note: '' },
    { id: 3,  zone: 'demo',  status: 'busy', note: '14:00' },
    { id: 2,  zone: 'demo',  status: 'free', note: '' },
    { id: 1,  zone: 'demo',  status: 'free', note: '' },

    // PS (right top) - 1 seat
    { id: 25, zone: 'ps',    status: 'off',  note: '' },

    // VIP (two rooms) - 4 PCs
    { id: 22, zone: 'vip',   status: 'free', note: '' },
    { id: 21, zone: 'vip',   status: 'free', note: '' },
    { id: 24, zone: 'vip',   status: 'free', note: '' },
    { id: 23, zone: 'vip',   status: 'free', note: '' },

    // MAIN (right bottom) - 10 PCs
    { id: 15, zone: 'main',  status: 'free', note: '' },
    { id: 14, zone: 'main',  status: 'busy', note: '18:00' },
    { id: 13, zone: 'main',  status: 'busy', note: '17:00' },
    { id: 12, zone: 'main',  status: 'free', note: '' },
    { id: 11, zone: 'main',  status: 'free', note: '' },
    { id: 20, zone: 'main',  status: 'free', note: '' },
    { id: 19, zone: 'main',  status: 'free', note: '' },
    { id: 18, zone: 'main',  status: 'free', note: '' },
    { id: 17, zone: 'main',  status: 'free', note: '' },
    { id: 16, zone: 'main',  status: 'busy', note: '18:00' }
  ],

  /**
   * Price list (two tariffs: weekday / weekend).
   * Prices in BYN ("р."). "—" means not available.
   */
  defaultPrices: {
    currency: 'BYN.',
    columns: ['Время/Зона', 'Demo', 'Main', 'Squad', 'VIP (DUO)', 'PS5'],
    weekday: {
      title: 'Будний день (все тарифы)',
      rows: [
        { time: '30 минут', values: ['—', '—', '—', '—', '8'] },
        { time: '1 час',    values: ['5', '7', '8', '9', '13'] },
        { time: '2 часа',   values: ['8', '11', '13', '15', '—'] },
        { time: '3 часа',   values: ['11', '14', '17', '20', '—'] },
        { time: '4 часа',   values: ['13', '17', '20', '24', '—'] },
        { time: '5 часов',  values: ['15', '19', '22', '26', '—'] }
      ]
    },
    weekend: {
      title: 'Выходной день (все тарифы)',
      rows: [
        { time: '30 минут', values: ['—', '—', '—', '—', '10'] },
        { time: '1 час',    values: ['6', '8', '9', '10', '15'] },
        { time: '2 часа',   values: ['9', '13', '15', '17', '—'] },
        { time: '3 часа',   values: ['12', '16', '19', '22', '—'] },
        { time: '4 часа',   values: ['14', '19', '23', '26', '—'] },
        { time: '5 часов',  values: ['17', '21', '25', '28', '—'] }
      ]
    }
  },

  /** Starter news items */
  defaultNews: [
    {
      id: 'n1',
      category: 'Акция',
      date: '2026-04-01',
      title: 'Ночной пакет по выгодной цене',
      text: 'Приходи после 22:00 и играй до утра по специальной ночной цене. Отличный вариант для длинных каток с друзьями — бронь по телефону или через сайт.'
    },
    {
      id: 'n2',
      category: 'Розыгрыш',
      date: '2026-04-05',
      title: 'Розыгрыш 5 часов в VIP-зоне',
      text: 'Подпишись на наш Instagram @gg_bereza, отметь друга в комментариях и участвуй в розыгрыше бесплатных часов в VIP. Победителя объявим в сторис.'
    },
    {
      id: 'n3',
      category: 'Обновление',
      date: '2026-04-10',
      title: 'Обновили ПК и систему бронирования',
      text: 'Добавили свежие игровые тайтлы и сделали удобную онлайн-бронь на сайте. Теперь выбрать место и отправить заявку на бронь можно за пару кликов.'
    }
  ],

  defaultBookings: []
};
