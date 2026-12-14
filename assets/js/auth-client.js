(function (window) {
  'use strict';

  // 只读本地伴侣数据客户端：壁纸前端不接触任何游戏账号凭据，
  // 仅向用户在 WE 属性栏填写的本地只读接口（推荐 http://127.0.0.1:...）拉取脱敏状态 JSON。
  var ET = window.ET;
  var endpoint = '';
  var state = { status: 'unconfigured', user: null, stats: null, error: '' };
  var inflight = null;

  function normalizeEndpoint(raw) {
    if (typeof raw !== 'string') return '';
    var trimmed = raw.trim();
    if (!trimmed) return '';
    return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : '';
  }

  function amount(value) {
    if (value == null || value === '') return null;
    var number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  function safeAvatar(value) {
    if (typeof value !== 'string') return '';
    var url = value.trim();
    if (/^https:\/\//i.test(url)) return url;
    if (/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(url)) return url;
    if (/^assets\/image\/[a-zA-Z0-9._-]+$/.test(url)) return url;
    return '';
  }

  function pickMetric(obj, curKey, maxKey) {
    if (!obj || typeof obj !== 'object') return { cur: null, max: null };
    return {
      cur: amount(obj.cur != null ? obj.cur : obj[curKey]),
      max: amount(obj.max != null ? obj.max : obj[maxKey])
    };
  }

  function parsePayload(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('伴侣返回了无效的 JSON。');
    var payload = raw.data && typeof raw.data === 'object' && (raw.data.user || raw.data.stats)
      ? raw.data
      : raw;
    var user = payload.user;
    var stats = payload.stats || {};
    if (!user || typeof user !== 'object' || !user.name) {
      throw new Error('伴侣响应缺少有效的 user 信息。');
    }
    return {
      user: {
        name: String(user.name),
        uid: user.uid == null ? '0000000000' : String(user.uid),
        level: amount(user.level),
        avatarUrl: safeAvatar(user.avatarUrl)
      },
      stats: {
        stamina: pickMetric(stats.stamina, 'curStamina', 'maxStamina'),
        daily: pickMetric(stats.daily, 'dailyActivation', 'maxDailyActivation'),
        bp: pickMetric(stats.bp, 'curLevel', 'maxLevel')
      }
    };
  }

  async function fetchCard(url) {
    var controller = new window.AbortController();
    var timeout = window.setTimeout(function () { controller.abort(); }, 10000);
    try {
      var response = await window.fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer'
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return parsePayload(await response.json());
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function emit() {
    if (ET.bus) ET.bus.emit('auth:update', state);
  }

  function setEndpoint(raw) {
    var next = normalizeEndpoint(raw);
    if (next === endpoint && state.status !== 'idle') return false;
    endpoint = next;
    if (!endpoint) {
      inflight = null;
      state.status = 'unconfigured';
      state.user = null;
      state.stats = null;
      state.error = '';
      emit();
      return false;
    }
    return true;
  }

  function refreshData() {
    if (!endpoint) {
      state.status = 'unconfigured';
      state.error = '';
      emit();
      return Promise.resolve(state);
    }
    if (inflight) return inflight;
    var target = endpoint;
    state.status = 'loading';
    state.error = '';
    emit();
    inflight = fetchCard(target).then(function (card) {
      if (target !== endpoint) return;
      state.user = card.user;
      state.stats = card.stats;
      state.status = 'active';
      state.error = '';
    }, function (error) {
      if (target !== endpoint) return;
      state.status = 'error';
      state.error = error && error.message ? error.message : '无法连接本地伴侣服务';
    }).then(function () {
      inflight = null;
      emit();
      return state;
    });
    return inflight;
  }

  ET.auth = {
    state: state,
    setEndpoint: setEndpoint,
    hasEndpoint: function () { return Boolean(endpoint); },
    refreshData: refreshData
  };
})(window);
