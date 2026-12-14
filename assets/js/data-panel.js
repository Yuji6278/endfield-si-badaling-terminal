(function (window, document) {
  'use strict';

  var ET = window.ET;
  var root;
  var panel = {};
  var meters;
  var defaultAvatar = 'assets/image/avatar_none.png';
  var avatarSource;

  function numberText(value) { return value == null ? '—' : String(value); }

  function setMeter(id, metric) {
    var value = metric && metric.cur;
    var max = metric && metric.max;
    var meter = meters[id];
    meter.current.textContent = numberText(value);
    meter.limit.textContent = value == null ? '' : ' / ' + numberText(max);
    meter.text.toggleAttribute('data-empty', value == null);
    meter.bar.max = max > 0 ? max : 1;
    meter.bar.value = value == null ? 0 : value;
  }

  function render(state) {
    var user = state.user;
    var unconfigured = state.status === 'unconfigured';
    var loading = state.status === 'loading';
    var failed = state.status === 'error';

    root.dataset.loggedIn = String(Boolean(user));
    root.dataset.status = state.status || 'unconfigured';

    var stats = state.stats || {};
    if (user) {
      panel.name.textContent = user.name;
      panel.uid.textContent = user.uid;
    } else if (unconfigured) {
      panel.name.textContent = '未连接伴侣';
      panel.uid.textContent = '0000000000';
    } else if (loading) {
      panel.name.textContent = '正在同步';
      panel.uid.textContent = '0000000000';
    } else {
      panel.name.textContent = '连接失败';
      panel.uid.textContent = '0000000000';
    }

    panel.level.textContent = numberText(user && user.level);
    var source = (user && user.avatarUrl) || defaultAvatar;
    if (source !== avatarSource) {
      avatarSource = source;
      panel.avatar.src = source;
    }
    setMeter('stamina', stats.stamina);
    setMeter('daily', stats.daily);
    setMeter('bp', stats.bp);

    panel.login.disabled = loading || unconfigured;
    if (loading) {
      panel.login.textContent = '更新中';
      panel.login.title = '正在从本地伴侣拉取最新数据';
    } else if (unconfigured) {
      panel.login.textContent = '未配置';
      panel.login.title = '请在 Wallpaper Engine 属性栏填写本地数据接口地址';
    } else if (failed) {
      panel.login.textContent = '重试';
      panel.login.title = state.error || '无法连接本地伴侣服务，点击重试';
    } else {
      panel.login.textContent = '刷新';
      panel.login.title = '点击立即刷新角色数据';
    }
    panel.login.setAttribute('aria-busy', String(loading));
  }

  ET.panel = {
    init: function (options) {
      root = options.root;
      panel.name = root.querySelector('#account-name');
      panel.uid = root.querySelector('#account-uid');
      panel.level = root.querySelector('#account-level');
      panel.avatar = root.querySelector('#account-avatar');
      panel.login = root.querySelector('#account-login');
      avatarSource = defaultAvatar;
      meters = Object.create(null);
      ['stamina', 'daily', 'bp'].forEach(function (id) {
        var text = root.querySelector('#' + id + '-value');
        meters[id] = {
          text: text,
          current: text.querySelector('[data-metric-current]'),
          limit: text.querySelector('[data-metric-limit]'),
          bar: root.querySelector('#' + id)
        };
      });
      panel.avatar.addEventListener('error', function () {
        if (panel.avatar.getAttribute('src') !== defaultAvatar) {
          avatarSource = defaultAvatar;
          panel.avatar.src = defaultAvatar;
        }
      });
      panel.login.addEventListener('click', function () {
        if (ET.auth && ET.auth.hasEndpoint()) ET.bus.emit('panel:refresh');
      });
    },
    render: render
  };
})(window, document);
