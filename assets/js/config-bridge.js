(function (window) {
  'use strict';

  var ET = window.ET = window.ET || {};
  var values = Object.create(null);
  var fromWallpaper = Object.create(null);
  var manual = Object.create(null);
  var listeners = Object.create(null);
  var pending = [];
  var changes = Object.create(null);
  var defaults;
  var loading;
  var loaded = false;
  var sawWallpaperEvent = false;
  var refreshToggle;
  var layoutVersion = 3;

  var choices = {
    week_layout: ['horizontal', 'vertical'],
    clock_layout: ['v1', 'v2'],
    clock_format: ['12', '24'],
    char_type: ['video', 'image', 'live2d']
  };
  var positionRange = [-20, 20];
  var audioOffsetRange = [-50, 50];
  var moduleScaleRange = [0.8, 1.2];
  var ranges = {
    week_offset_x: positionRange,
    week_offset_y: positionRange,
    week_size: moduleScaleRange,
    clock_offset_x: positionRange,
    clock_offset_y: positionRange,
    clock_size: moduleScaleRange,
    audio_offset_x: audioOffsetRange,
    audio_offset_y: audioOffsetRange,
    audio_size: [0.6, 1.4],
    data_offset_x: positionRange,
    data_offset_y: positionRange,
    data_size: [0.8, 1.2],
    audio_sensitivity: [0.5, 2],
    audio_bars: [64, 128],
    audio_gap: [0.15, 1],
    audio_brightness: [1, 2],
    audio_gravity: [0.5, 4],
    char_scale: [0.6, 1.4],
    char_offset_x: [-20, 20],
    tilt_sensitivity_x: [0, 3],
    tilt_sensitivity_y: [0, 3],
    bgm_volume: [0, 100]
  };

  function color(value) {
    if (typeof value !== 'string') return undefined;
    var parts = value.trim().split(/\s+/).map(Number);
    if (parts.length !== 3 || !parts.every(function (part) {
      return Number.isFinite(part) && part >= 0 && part <= 1;
    })) return undefined;
    return 'rgb(' + parts.map(function (part) { return Math.round(part * 255); }).join(', ') + ')';
  }

  function normalize(key, value) {
    if (key === 'schemecolor') return color(value);
    if (choices[key]) {
      var choice = String(value);
      return choices[key].indexOf(choice) !== -1 ? choice : undefined;
    }
    if (ranges[key]) {
      if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
      var number = Number(value);
      var range = ranges[key];
      if (!Number.isFinite(number)) return undefined;
      number = Math.max(range[0], Math.min(range[1], number));
      if (key === 'audio_bars' || key === 'char_offset_x' || range === audioOffsetRange) {
        return Math.round(number);
      }
      return number;
    }
    if (typeof defaults[key] === 'boolean') return typeof value === 'boolean' ? value : undefined;
    return typeof value === 'string' ? value.trim() : undefined;
  }

  function update(key) {
    var raw = manual[key];
    if (raw === undefined) raw = fromWallpaper[key];
    if (raw === undefined) raw = defaults[key];
    var value = normalize(key, raw);
    if (values[key] === value) return;
    values[key] = value;
    (listeners[key] || []).slice().forEach(function (listener) { listener(value); });
  }

  function save(key, layer) {
    if (!loaded) {
      changes[key] = layer;
      return Promise.resolve();
    }
    var properties = Object.assign({}, layer);
    return ET.storage.set(key, { layoutVersion: layoutVersion, properties: properties });
  }

  function accept(layer, key, value) {
    if (!Object.prototype.hasOwnProperty.call(defaults, key) || normalize(key, value) === undefined) return false;
    if (layer[key] === value) return false;
    layer[key] = value;
    update(key);
    return true;
  }

  function applyWallpaperValues(entries, initial) {
    var changed = false;
    Object.keys(entries).forEach(function (key) {
      if (initial && fromWallpaper[key] !== undefined &&
          normalize(key, entries[key]) === normalize(key, defaults[key])) return;
      if (accept(fromWallpaper, key, entries[key])) changed = true;
    });
    if (changed) save('et_wallpaper_properties', fromWallpaper);
  }

  function applyUserProperties(props) {
    if (!props) return;
    var entries = Object.create(null);
    Object.keys(props).forEach(function (key) {
      if (!props[key] || !Object.prototype.hasOwnProperty.call(props[key], 'value')) return;
      entries[key] = props[key].value;
    });
    if (!Object.keys(entries).length) return;
    var fullPacket = entries.week_layout !== undefined && entries.clock_layout !== undefined &&
      entries.audio_show !== undefined && entries.data_offset_x !== undefined;
    if (typeof entries.update_data === 'boolean') {
      var trigger = !fullPacket && refreshToggle !== entries.update_data;
      refreshToggle = entries.update_data;
      if (trigger && ET.bus) ET.bus.emit('panel:refresh');
    }
    delete entries.update_data;
    if (!Object.keys(entries).length) return;
    var initial = !sawWallpaperEvent && fullPacket;
    sawWallpaperEvent = true;
    if (loaded) applyWallpaperValues(entries, initial);
    else pending.push({ entries: entries, initial: initial });
  }

  function restore(layer, saved) {
    var current = saved && saved.layoutVersion === layoutVersion;
    var entries = current ? saved.properties || {} : saved || {};
    Object.keys(entries).forEach(function (key) {
      if (!current && (key === 'week_layout' || key === 'clock_layout' || key === 'audio_style')) return;
      if (layer[key] === undefined) accept(layer, key, entries[key]);
    });
  }

  ET.config = {
    values: values,
    init: function (initialDefaults) {
      if (loading) return loading;
      defaults = initialDefaults;
      Object.keys(defaults).forEach(update);
      loading = Promise.all([
        ET.storage.get('et_wallpaper_properties', {}),
        ET.storage.get('et_manual_properties', {})
      ]).then(function (records) {
        restore(manual, records[1]);
        restore(fromWallpaper, records[0]);
        pending.forEach(function (packet) { applyWallpaperValues(packet.entries, packet.initial); });
        pending = [];
        loaded = true;
        return Promise.all(Object.keys(changes).map(function (key) {
          return save(key, changes[key]);
        }));
      }).then(function () { return ET.config; });
      return loading;
    },
    get: function (key) { return values[key]; },
    set: function (key, value) {
      if (defaults && accept(manual, key, value)) return save('et_manual_properties', manual);
      return Promise.resolve();
    },
    on: function (key, listener) {
      listeners[key] = listeners[key] || [];
      listeners[key].push(listener);
      return function () {
        var index = listeners[key].indexOf(listener);
        if (index !== -1) listeners[key].splice(index, 1);
      };
    }
  };

  window.wallpaperPropertyListener = {
    applyUserProperties: applyUserProperties,
    applyGeneralProperties: function () {},
    setPaused: function (paused) {
      if (ET.bus) ET.bus.emit('wallpaper-paused', paused);
    }
  };
})(window);
