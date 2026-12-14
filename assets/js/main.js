(function (window, document) {
  'use strict';

  var ET = window.ET;
  var listeners = Object.create(null);

  ET.version = '0.2.1';
  ET.bus = {
    on: function (event, callback) {
      listeners[event] = listeners[event] || [];
      listeners[event].push(callback);
      return function () {
        var index = listeners[event].indexOf(callback);
        if (index !== -1) listeners[event].splice(index, 1);
      };
    },
    emit: function (event, value) {
      (listeners[event] || []).slice().forEach(function (callback) { callback(value); });
    }
  };

  var defaults = {
    schemecolor: '0.78 0.82 0.6',
    week_show: true,
    week_layout: 'vertical',
    week_offset_x: 0,
    week_offset_y: 0,
    week_size: 1,
    data_show: true,
    data_offset_x: 0,
    data_offset_y: 0,
    data_size: 1,
    companion_url: '',
    clock_show: true,
    clock_layout: 'v2',
    clock_offset_x: 0,
    clock_offset_y: 0,
    clock_size: 1,
    clock_format: '24',
    clock_plate: true,
    audio_show: true,
    audio_offset_x: 0,
    audio_offset_y: -1,
    audio_size: 1,
    audio_sensitivity: 1.6,
    audio_bars: 120,
    audio_gap: 0.35,
    audio_brightness: 1,
    audio_gravity: 1.6,
    char_type: 'video',
    custom_video: '',
    custom_image: '',
    char_scale: 1,
    char_offset_x: 0,
    tilt_sensitivity_x: 1,
    tilt_sensitivity_y: 1,
    bgm_volume: 35,
    bgm_enabled: true,
    custom_bgm: ''
  };

  var stage = document.getElementById('stage');
  var week = document.getElementById('panel-week');
  var weekPosition = document.getElementById('week-position');
  var clock = document.getElementById('panel-clock');
  var clockPosition = document.getElementById('clock-position');
  var data = document.getElementById('panel-data');
  var dataPosition = document.getElementById('data-position');
  var audio = document.getElementById('panel-audio');
  var config = ET.config;
  // 基准 = 副屏（2560x1440）上验收过的画面：偏移 0 / 大小 1.00 即冻结时那一版
  var weekBaselines = { vertical: { x: 3.2, y: 6.2, size: 0.8 }, horizontal: { x: 3.2, y: 64.8, size: 0.8 } };
  var clockBaseline = { x: 9.05, y: 54.7, size: 1 };
  var dataBaseline = { x: 67.15, y: 54.2, size: 0.9 };
  var audioBaseline = { x: 50, y: 94, originX: 50, originY: 100 };

  function setting(key) {
    var value = config.get(key);
    return value === undefined ? defaults[key] : value;
  }

  function bindPosition(panel, prefix, getBaseline) {
    var xKey = prefix + '_offset_x';
    var yKey = prefix + '_offset_y';
    var sizeKey = prefix + '_size';

    function reposition() {
      var baseline = getBaseline();
      panel.style.setProperty('--module-x', (baseline.x + setting(xKey)) + '%');
      panel.style.setProperty('--module-y', (baseline.y + setting(yKey)) + '%');
      panel.style.setProperty('--module-origin-x', (baseline.originX || 0) + '%');
      panel.style.setProperty('--module-origin-y', (baseline.originY || 0) + '%');
      panel.style.setProperty('--module-scale', (baseline.size || 1) * setting(baseline.sizeKey || sizeKey));
    }

    [xKey, yKey, sizeKey].forEach(function (key) { config.on(key, reposition); });
    return reposition;
  }

  var positionWeek = bindPosition(weekPosition, 'week', function () {
    return weekBaselines[setting('week_layout')] || weekBaselines.vertical;
  });
  var positionClock = bindPosition(clockPosition, 'clock', function () { return clockBaseline; });
  var positionData = bindPosition(dataPosition, 'data', function () { return dataBaseline; });
  var positionAudio = bindPosition(audio, 'audio', function () { return audioBaseline; });

  function clockFormat(value) { return value === '12' ? '12h' : '24h'; }

  ET.character.init({
    container: document.getElementById('background'),
    type: defaults.char_type,
    videoSrc: defaults.custom_video,
    imageSrc: defaults.custom_image
  });
  ET.week.init(week.querySelector('svg'));
  ET.clock.init({
    el: clock, format: clockFormat(defaults.clock_format),
    onWeekday: ET.week.setDay
  });
  ET.panel.init({ root: data });
  ET.panelTilt.init([
    { mount: weekPosition, panel: week, sensitivity: 2 },
    { mount: clockPosition, panel: clock, sensitivity: 2 },
    { mount: dataPosition, panel: data, sensitivity: 1.5 }
  ]);
  function applyTiltSensitivity() {
    ET.panelTilt.setSensitivity(setting('tilt_sensitivity_x'), setting('tilt_sensitivity_y'));
  }
  config.on('tilt_sensitivity_x', applyTiltSensitivity);
  config.on('tilt_sensitivity_y', applyTiltSensitivity);
  applyTiltSensitivity();

  ET.audio.init({
    canvas: document.getElementById('audio-canvas'), style: 'bars',
    sensitivity: defaults.audio_sensitivity, bars: defaults.audio_bars,
    gap: defaults.audio_gap, brightness: defaults.audio_brightness,
    gravity: defaults.audio_gravity
  });

  function syncWeek() {
    var visible = Boolean(setting('week_show'));
    var layout = setting('week_layout');
    week.hidden = !visible;
    if (!visible) ET.panelTilt.reset(week);
    week.dataset.layout = layout;
    ET.week.setLayout(layout);
    positionWeek();
  }

  function syncClock() {
    var visible = Boolean(setting('clock_show'));
    var layout = setting('clock_layout');
    clock.hidden = !visible;
    if (!visible) ET.panelTilt.reset(clock);
    clock.dataset.layout = layout;
    ET.clock.setLayout(layout);
    positionClock();
  }

  function syncAudio() {
    var visible = Boolean(setting('audio_show'));
    audio.hidden = !visible;
    audio.dataset.layout = visible ? 'bars' : 'hidden';
    if (visible) ET.audio.setStyle('bars');
    ET.audio.setVisible(visible);
    positionAudio();
  }

  function syncDataPanel() {
    var visible = Boolean(setting('data_show'));
    data.hidden = !visible;
    if (!visible) ET.panelTilt.reset(data);
    positionData();
    var url = setting('companion_url');
    ET.auth.setEndpoint(url);
    if (visible && ET.auth.hasEndpoint()) {
      ET.auth.refreshData();
    }
  }

  config.on('schemecolor', function (value) { stage.style.setProperty('--scheme-color', value); });
  config.on('week_show', syncWeek);
  config.on('week_layout', syncWeek);
  config.on('clock_show', syncClock);
  config.on('clock_layout', syncClock);
  config.on('clock_format', function (value) { ET.clock.setFormat(clockFormat(value)); });
  config.on('clock_plate', function (value) {
    stage.dataset.plate = value ? 'on' : 'off';
  });
  config.on('data_show', function (value) {
    data.hidden = !value;
    if (data.hidden) ET.panelTilt.reset(data);
    else if (ET.auth.hasEndpoint()) ET.auth.refreshData();
  });
  config.on('companion_url', function (value) {
    var configured = ET.auth.setEndpoint(value);
    if (configured && setting('data_show')) ET.auth.refreshData();
  });
  config.on('audio_show', syncAudio);
  config.on('audio_sensitivity', ET.audio.setSensitivity);
  config.on('audio_bars', ET.audio.setBars);
  config.on('audio_gap', ET.audio.setGap);
  config.on('audio_brightness', ET.audio.setBrightness);
  config.on('audio_gravity', ET.audio.setGravity);
  config.on('char_type', function (value) { ET.character.setType(value); });
  config.on('custom_video', function (value) { ET.character.setVideoSource(value); });
  config.on('custom_image', function (value) { ET.character.setImageSource(value); });
  config.on('char_scale', ET.character.setScale);
  config.on('char_offset_x', ET.character.setOffset);

  ET.bgm.init({
    volume: defaults.bgm_volume,
    enabled: defaults.bgm_enabled,
    src: defaults.custom_bgm
  });
  config.on('bgm_volume', ET.bgm.setVolume);
  config.on('bgm_enabled', function (value) {
    ET.bgm.setEnabled(value);
    ET.bgm.nudge();
  });
  config.on('custom_bgm', function (value) {
    ET.bgm.setSource(value);
    ET.bgm.nudge();
  });

  ET.bus.on('wallpaper-paused', function (paused) {
    if (paused) ET.character.pause();
    else ET.character.play();
    ET.audio.setPaused(paused);
    ET.bgm.setPaused(paused);
    ET.panelTilt.setPaused(paused);
  });

  ET.bus.on('auth:update', ET.panel.render);
  ET.bus.on('panel:refresh', function () {
    if (setting('data_show') && ET.auth.hasEndpoint()) ET.auth.refreshData();
  });

  function applyLayouts() {
    syncWeek();
    syncClock();
    syncAudio();
    ET.character.setImageSource(setting('custom_image'));
    ET.character.setVideoSource(setting('custom_video'));
    ET.character.setType(setting('char_type'));
    ET.bgm.setSource(setting('custom_bgm'));
    syncDataPanel();
  }

  ET.panel.render(ET.auth.state);
  applyLayouts();
  config.init(defaults).then(applyLayouts, applyLayouts);
  window.setInterval(function () {
    if (setting('data_show') && ET.auth.hasEndpoint()) ET.auth.refreshData();
  }, 300000);
})(window, document);
