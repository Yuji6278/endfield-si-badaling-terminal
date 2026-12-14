(function (window, document) {
  'use strict';

  // 壁纸内置与自定义 BGM：<audio> 播放音频，Web Audio 并联取频谱喂给 ET.audio，
  // gain 只走输出通路，所以调音量不会把频谱一起掐死；无音频时静默退回系统频谱。
  var ET = window.ET;
  var DEFAULT_BGM = 'assets/audio/bgm_default.ogg';
  var BANDS = 64;
  var FREQ_MIN = 20;
  var FREQ_MAX = 16000;
  var VOLUME_EXP = 1.4;
  var SILENT_FRAME_LIMIT = 60;

  var audio = null;
  var ctx = null;
  var source = null;
  var analyser = null;
  var gain = null;
  var freqBytes = null;
  var edges = null;
  var samples = new Float32Array(BANDS);
  var volume = 0.35;
  var enabled = true;
  var paused = false;
  var frame = null;
  var retryTimer = null;
  var retryCount = 0;
  var silentFrames = 0;
  var degraded = false;
  var degradeReason = '';
  var graphError = '';
  var bound = false;

  var customPath = '';
  var candidates = [];
  var candidateIndex = 0;
  var currentSrc = '';
  var available = false;
  var loadSeq = 0;

  function toUrls(path) {
    if (ET.media && ET.media.toUrls) return ET.media.toUrls(path);
    return path ? [path] : [];
  }

  function ampOf(value) {
    if (!(value > 0)) return 0;
    return Math.pow(value > 1 ? 1 : value, VOLUME_EXP);
  }

  function currentAmp() {
    return enabled ? ampOf(volume) : 0;
  }

  function applyGain() {
    var amp = currentAmp();
    if (gain) gain.gain.value = amp;
    if (degraded && audio) audio.volume = amp;
  }

  function buildEdges(binCount, sampleRate) {
    var limit = Math.min(FREQ_MAX, sampleRate / 2);
    var table = new Float64Array(BANDS + 1);
    for (var index = 0; index <= BANDS; index++) {
      table[index] = FREQ_MIN * Math.pow(limit / FREQ_MIN, index / BANDS);
    }
    var binHz = sampleRate / (2 * binCount);
    var bins = new Int32Array(BANDS + 1);
    for (var edge = 0; edge <= BANDS; edge++) {
      bins[edge] = Math.max(0, Math.min(binCount - 1, Math.round(table[edge] / binHz)));
    }
    return { bins: bins };
  }

  function buildGraph() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass || !audio) return false;
    try {
      ctx = new AudioContextClass();
      source = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.72;
      gain = ctx.createGain();
      gain.gain.value = currentAmp();
      source.connect(analyser);
      source.connect(gain);
      gain.connect(ctx.destination);
      freqBytes = new Uint8Array(analyser.frequencyBinCount);
      edges = buildEdges(analyser.frequencyBinCount, ctx.sampleRate);
      return true;
    } catch (error) {
      graphError = String(error && error.name) + ': ' + String(error && error.message);
      ctx = null;
      source = null;
      analyser = null;
      gain = null;
      return false;
    }
  }

  function clearRetry() {
    if (retryTimer) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function buildCandidates() {
    var list = [];
    var trimmed = customPath ? customPath.trim() : '';
    if (trimmed) {
      // 用户若只填了文件名（如 my_bgm.mp3），自动拼接到 assets/audio/ 下
      var resolved = trimmed;
      if (!/^(?:https?:|file:|blob:|data:|assets\/|[a-zA-Z]:[\\/]|[a-zA-Z]%3A)/i.test(trimmed) &&
          trimmed.indexOf('/') === -1 && trimmed.indexOf('\\') === -1) {
        resolved = 'assets/audio/' + trimmed;
      }
      var customUrls = toUrls(resolved);
      for (var i = 0; i < customUrls.length; i++) {
        if (list.indexOf(customUrls[i]) === -1) list.push(customUrls[i]);
      }
    }
    if (list.indexOf(DEFAULT_BGM) === -1) list.push(DEFAULT_BGM);
    return list;
  }

  function tryNextSource(seq) {
    if (seq !== loadSeq || !audio) return;
    clearRetry();
    if (candidateIndex >= candidates.length) {
      available = false;
      currentSrc = '';
      audio.pause();
      audio.removeAttribute('src');
      ET.audio.setBuiltinActive(false);
      return;
    }
    currentSrc = candidates[candidateIndex++];
    available = true;
    retryCount = 0;
    silentFrames = 0;
    audio.src = currentSrc;
    audio.load();
    applyGain();
    if (enabled && !paused) play();
  }

  function reloadSource() {
    loadSeq++;
    candidates = buildCandidates();
    candidateIndex = 0;
    tryNextSource(loadSeq);
  }

  function bindElement(element) {
    audio = element;
    if (bound) return;
    bound = true;
    audio.addEventListener('playing', function () {
      if (!degraded) ET.audio.setBuiltinActive(true);
    });
    audio.addEventListener('pause', function () { ET.audio.setBuiltinActive(false); });
    audio.addEventListener('error', function () {
      ET.audio.setBuiltinActive(false);
      if (available) tryNextSource(loadSeq);
    });
  }

  function resumeContext() {
    if (ctx && ctx.state === 'suspended' && ctx.resume) {
      var result = ctx.resume();
      if (result && result.catch) result.catch(function () {});
    }
  }

  function play() {
    if (!audio || !available || !currentSrc || !enabled || paused) return;
    resumeContext();
    var result = audio.play();
    if (result && result.catch) {
      result.catch(function () { scheduleRetry(); });
    }
  }

  function scheduleRetry() {
    if (!available || !enabled || paused || retryTimer || retryCount > 20) return;
    retryTimer = window.setTimeout(function () {
      retryTimer = null;
      retryCount++;
      play();
    }, 2000);
  }

  function degrade(reason) {
    if (degraded) return;
    degraded = true;
    degradeReason = reason;
    try {
      if (source) source.disconnect();
      if (gain) gain.disconnect();
    } catch (error) {}
    if (ctx && ctx.close) {
      var closing = ctx.close();
      if (closing && closing.catch) closing.catch(function () {});
    }
    source = null;
    analyser = null;
    gain = null;
    ctx = null;
    freqBytes = null;
    edges = null;
    ET.audio.setBuiltinActive(false);

    var resumeAt = audio.currentTime;
    var rebuilt = document.createElement('audio');
    rebuilt.id = audio.id;
    if (currentSrc) rebuilt.src = currentSrc;
    rebuilt.loop = true;
    rebuilt.preload = 'auto';
    rebuilt.hidden = true;
    audio.parentNode.replaceChild(rebuilt, audio);
    audio = rebuilt;
    bound = false;
    bindElement(rebuilt);
    audio.addEventListener('loadedmetadata', function seek() {
      audio.removeEventListener('loadedmetadata', seek);
      if (resumeAt > 0 && audio.duration > resumeAt) audio.currentTime = resumeAt;
    });
    applyGain();
    play();
    if (window.console && console.info) console.info('[bgm] analyser unavailable, ' + reason);
  }

  function tick() {
    if (!analyser || paused || degraded) { frame = null; return; }
    frame = window.requestAnimationFrame(tick);
    if (!audio || !available || audio.paused) return;
    analyser.getByteFrequencyData(freqBytes);
    var bins = edges.bins;
    var sum = 0;
    for (var band = 0; band < BANDS; band++) {
      var from = bins[band];
      var to = bins[band + 1] > from ? bins[band + 1] : from + 1;
      var total = 0;
      for (var bin = from; bin < to; bin++) total += freqBytes[bin];
      var peak = total / (to - from) / 255;
      samples[band] = peak > 1 ? 1 : peak;
      sum += peak;
    }
    if (sum > 0.02) {
      silentFrames = 0;
      ET.audio.feedBuiltin(samples);
    } else if (ctx && ctx.state === 'running' && audio.readyState >= 3 && audio.currentTime > 0.2) {
      if ((silentFrames += 1) > SILENT_FRAME_LIMIT) degrade('silent analyser');
    }
  }

  function startLoop() {
    if (!frame && analyser && !paused && !degraded) {
      frame = window.requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = null;
  }

  ET.bgm = {
    init: function (options) {
      var element = document.getElementById('bgm');
      if (!element) return;
      bindElement(element);
      var initial = options && options.volume !== undefined ? Number(options.volume) : NaN;
      if (Number.isFinite(initial)) volume = Math.max(0, Math.min(1, initial / 100));
      enabled = options && options.enabled !== undefined ? !!options.enabled : enabled;
      customPath = options && typeof options.src === 'string' ? options.src.trim() : '';
      paused = false;
      if (!buildGraph()) degraded = true;
      applyGain();
      if (!degraded) startLoop();
      reloadSource();
      document.addEventListener('pointerdown', function onGesture() {
        document.removeEventListener('pointerdown', onGesture);
        play();
      });
      window.addEventListener('focus', play);
    },
    setSource: function (path) {
      var next = typeof path === 'string' ? path.trim() : '';
      if (next === customPath) return;
      customPath = next;
      reloadSource();
    },
    setVolume: function (value) {
      var next = Number(value);
      if (!Number.isFinite(next)) return;
      volume = Math.max(0, Math.min(1, next / 100));
      applyGain();
      if (enabled && !paused && available && audio && audio.paused) play();
    },
    setEnabled: function (value) {
      enabled = !!value;
      applyGain();
      if (enabled) play();
      else {
        clearRetry();
        if (audio) audio.pause();
      }
    },
    setPaused: function (value) {
      paused = !!value;
      if (paused) {
        clearRetry();
        stopLoop();
        if (audio) audio.pause();
      } else {
        startLoop();
        play();
      }
    },
    nudge: function () { if (enabled && !paused && available) play(); },
    isDegraded: function () { return degraded; },
    state: function () {
      return {
        volume: volume, enabled: enabled, available: available, src: currentSrc,
        degraded: degraded, degradeReason: degradeReason, graphError: graphError,
        playing: audio ? !audio.paused : false,
        readyState: audio ? audio.readyState : 0,
        context: ctx ? ctx.state : 'none'
      };
    }
  };
})(window, document);
