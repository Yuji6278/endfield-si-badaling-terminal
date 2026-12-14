(function (window) {
  'use strict';

  var ET = window.ET;

  // ===== 响应内核常量 =====
  // 频谱解析：WE 给 128 个 float（左 64 + 右 64），取两声道较大值
  var bands = 64;
  var BASS_END = 6;        // 0-5   低频
  var MID_END = 24;        // 6-23  中频
  // 24-63 高频
  var BASELINE_TAU = 0.4;  // 自适应基线时间常数（秒）
  var EVENT_COOLDOWN = 0.13;
  var DETECT_SENSITIVITY = 0.65;
  var ATTACK = 0.72;       // 包络攻击：鼓点立刻跳
  var RELEASE = 0.10;      // 包络释放：留给圆环和判定，条走重力
  var GAIN_TAU = 0.8;      // 自动增益跟踪时间常数，慢于鼓点，避免跟着抽

  var frameInterval = 1000 / 30;
  var pointsX = new Float32Array(256);
  var pointsY = new Float32Array(256);

  // 竖条配色：[左端, 右端]，中间线性插值
  var palettes = {
    'black-red': [[18, 15, 14], [122, 35, 38]],
    'red-black': [[122, 35, 38], [18, 15, 14]],
    'jade-gold': [[114, 196, 170], [199, 163, 71]]
  };
  var paletteName = 'red-black';

  // 底部交织丝：三条全部锚在频谱基线上，靠不同的振幅/相位/速度互相穿插，统一白色。
  // 两端各多伸出约 3 个条宽，并在伸出段里把 alpha 渐变到 0，不留硬切口。
  var strands = [
    { width: 2.0, rgb: '255,255,255', alpha: 0.95, blur: 10, speed: 0.00035, phase: 0, amp: 1.00 },
    { width: 1.5, rgb: '255,255,255', alpha: 0.76, blur: 8, speed: 0.00027, phase: 1.9, amp: 0.66 },
    { width: 1.2, rgb: '244,248,247', alpha: 0.58, blur: 7, speed: 0.00017, phase: 5.1, amp: 0.40 }
  ];
  // 条区左右各让出的比例（≈3.6 个条宽），这段只跑交织带的尾巴
  var EDGE_PAD = 0.038;

  // ===== 内核状态 =====
  var raw = new Float32Array(bands);      // 当前帧原始频谱
  var prev = new Float32Array(bands);     // 上一帧，算谱通量
  var env = new Float32Array(bands);      // 攻击/释放包络（圆环、游丝用）
  var barLevel = new Float32Array(256);   // 条的显示高度（物理量）
  var barVel = new Float32Array(256);     // 条的下落速度
  var bandFlux = new Float64Array(3);
  var adaptMean = new Float64Array(3);
  var adaptDev = new Float64Array(3);
  var cooldown = new Float64Array(3);
  var strength = new Float64Array(3);
  var active = new Uint8Array(3);
  var bandEnergy = new Float64Array(3);

  var bass = 0;
  var mid = 0;
  var treble = 0;
  var loudness = 0;        // 平滑响度，喂自动增益
  var autoGain = 1;
  var kick = 0;
  var clap = 0;
  var hiHat = 0;
  var beat = 0;
  var onset = 0;
  var beatPulse = 0;       // 绘制用重拍脉冲，指数衰减
  var warmFrames = 0;
  var lastFeed = 0;

  var palette = [];
  var canvas;
  var context;
  var width;
  var height;
  var frame;
  var lastFrame = -Infinity;
  var lastSound = -Infinity;
  var style;
  var sensitivity;
  var bars;
  var gap = 0.33;
  var brightness = 1;
  var gravity = 1.6;       // 回落速度（越大落得越快）
  var visible;
  var paused;
  var registered = false;
  var builtinActive = false;
  var builtinLast = -Infinity;

  function clamp01(value) {
    return value < 0 ? 0 : value > 1 ? 1 : value;
  }

  // ===== 内核：谱分析 + 节拍检测 =====
  // 移植自 ShadowNineX/wallpaper-engine 的 createAudioAnalyzer（MIT）：
  // 逐 bin 谱通量 -> 三带汇总 -> 自适应均值/标准差阈值 + 冷却 -> 分类 kick / clap / hiHat
  function analyze(dt) {
    var bassSum = 0;
    var midSum = 0;
    var trebleSum = 0;
    var index;

    bandFlux[0] = 0;
    bandFlux[1] = 0;
    bandFlux[2] = 0;

    for (index = 0; index < bands; index++) {
      var current = raw[index];
      var rise = current - prev[index];
      if (rise < 0) rise = 0;
      if (index < BASS_END) {
        bassSum += current;
        bandFlux[0] += rise;
      } else if (index < MID_END) {
        midSum += current;
        bandFlux[1] += rise;
      } else {
        trebleSum += current;
        bandFlux[2] += rise;
      }
      prev[index] = current;

      // 包络：攻击快、释放慢，给圆环和游丝一个柔和的电平
      var target = current;
      var rate = target > env[index] ? ATTACK : RELEASE;
      env[index] += (target - env[index]) * rate;
    }

    bass = bassSum / BASS_END;
    mid = midSum / (MID_END - BASS_END);
    treble = trebleSum / (bands - MID_END);
    bandEnergy[0] = bass;
    bandEnergy[1] = mid;
    bandEnergy[2] = treble;

    bandFlux[0] /= BASS_END;
    bandFlux[1] /= (MID_END - BASS_END);
    bandFlux[2] /= (bands - MID_END);

    // 自动增益：只做向上补偿（安静音源帮忙放大），响的时候不压，
    // 否则小声响了、大声反而被压平，观感还不如固定灵敏度
    var loud = bass * 0.5 + mid * 0.3 + treble * 0.2;
    loudness += (loud - loudness) * (1 - Math.exp(-dt / GAIN_TAU));
    var gainTarget = clamp01(0.30 / (loudness + 0.12), 1, 2.2);
    autoGain += (gainTarget - autoGain) * (1 - Math.exp(-dt / (GAIN_TAU * 0.5)));

    var thresholdMultiplier = 3.1 - DETECT_SENSITIVITY * 1.9;
    var minimumFlux = 0.055 - DETECT_SENSITIVITY * 0.045;
    var minimumEnergy = 0.11 - DETECT_SENSITIVITY * 0.09;
    var alpha = 1 - Math.exp(-dt / BASELINE_TAU);
    var warmingUp = warmFrames < 3;

    kick = 0;
    clap = 0;
    hiHat = 0;
    beat = 0;
    onset = 0;

    for (var band = 0; band < 3; band++) {
      cooldown[band] = Math.max(0, cooldown[band] - dt);
      var mean = adaptMean[band];
      var deviation = adaptDev[band];
      var threshold = Math.max(minimumFlux,
        mean + thresholdMultiplier * Math.max(deviation, minimumFlux * 0.25));
      var flux = bandFlux[band];

      active[band] = 0;
      strength[band] = 0;
      if (!warmingUp && cooldown[band] === 0 && bandEnergy[band] >= minimumEnergy && flux > threshold) {
        active[band] = 1;
        strength[band] = Math.min(1, flux / (threshold * 2));
        cooldown[band] = EVENT_COOLDOWN;
      }

      var learning = Math.min(flux, threshold * 1.5);
      var updatedMean = mean + alpha * (learning - mean);
      adaptMean[band] = updatedMean;
      adaptDev[band] = deviation + alpha * (Math.abs(learning - updatedMean) - deviation);
    }

    if (warmingUp) {
      warmFrames++;
    } else {
      var lowFlux = bandFlux[0];
      var midFlux = bandFlux[1];
      var highFlux = bandFlux[2];
      if (active[0] !== 0 && lowFlux >= midFlux * 0.5 && lowFlux >= highFlux * 0.35) {
        kick = strength[0];
      }
      var clapHit = active[1] !== 0 && active[2] !== 0
        && midFlux >= highFlux * 0.35 && highFlux >= midFlux * 0.35
        && midFlux + highFlux >= lowFlux * 1.15;
      if (clapHit) {
        clap = Math.min(strength[1], strength[2]);
      } else if (active[2] !== 0 && highFlux >= midFlux * 1.5 && highFlux >= lowFlux * 1.5) {
        hiHat = strength[2];
      }
      beat = Math.max(kick, clap);
      onset = Math.max(strength[0], strength[1], strength[2]);
    }

    // 重拍：kick 为主，clap 次之，送一个一次性脉冲给绘制层
    if (kick > beatPulse) beatPulse = kick;
  }

  function feed(samples, force) {
    // 壁纸自带 BGM 正在播放时，自音频频谱优先，主人系统音频的 128 值整包丢弃，
    // 否则两路交替写入 raw 会把频谱抖成两首歌的叠加
    if (!force && builtinActive && window.performance.now() - builtinLast < 300) return;
    var now = window.performance.now();
    if (!context) return;
    var dt = lastFeed ? (now - lastFeed) / 1000 : 1 / 30;
    if (dt < 1 / 240) dt = 1 / 240;
    if (dt > 0.2) dt = 0.2;
    lastFeed = now;

    var stereo = samples.length >= bands * 2;
    var peak = 0;
    for (var index = 0; index < bands; index++) {
      var left = Number(samples[index]) || 0;
      var right = stereo ? Number(samples[index + bands]) || 0 : 0;
      var value = left > right ? left : right;
      raw[index] = value < 0 ? 0 : value > 1 ? 1 : value;
      if (raw[index] > peak) peak = raw[index];
    }
    if (peak > 0.002) lastSound = now;
    analyze(dt);
  }

  // 壁纸自带 BGM：由 bgm.js 每秒 30 次推 64 个对数分箱（0..1），跟系统音频共用同一内核
  function feedBuiltin(samples) {
    if (!context) return;
    builtinLast = window.performance.now();
    feed(samples, true);
  }

  function setBuiltinActive(value) {
    builtinActive = !!value;
    if (!builtinActive) {
      raw.fill(0);
      prev.fill(0);
      lastSound = -Infinity;
    }
  }

  function registerAudio() {
    if (registered) return;
    if (typeof window.wallpaperRegisterAudioListener !== 'function') return;
    window.wallpaperRegisterAudioListener(feed);
    registered = true;
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    var ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  // 横向渐变，亮度做向白混合（brightness=1 即原色，越大越亮）。
  // 上限压到 55%：拉满是纯白的话条和曲线会一起消失，滑块后半段等于废的
  function updatePalette() {
    var ends = palettes[paletteName] || palettes['black-red'];
    var lift = Math.max(0, Math.min(1, (brightness - 1) * 0.55));
    palette = [];
    for (var index = 0; index < 256; index++) {
      var t = index / 255;
      var channels = ends[0].map(function (channel, i) {
        var value = channel + (ends[1][i] - channel) * t;
        return Math.min(255, Math.round(value + (255 - value) * lift));
      });
      palette.push(channels.join(','));
    }
  }

  function paletteAt(ratio) {
    return palette[Math.max(0, Math.min(255, Math.round(ratio * 255)))];
  }

  function trace(count, closed) {
    context.beginPath();
    if (closed) context.moveTo((pointsX[count - 1] + pointsX[0]) / 2, (pointsY[count - 1] + pointsY[0]) / 2);
    else context.moveTo(pointsX[0], pointsY[0]);
    for (var index = closed ? 0 : 1; index < (closed ? count : count - 1); index++) {
      var next = (index + 1) % count;
      context.quadraticCurveTo(pointsX[index], pointsY[index], (pointsX[index] + pointsX[next]) / 2,
        (pointsY[index] + pointsY[next]) / 2);
    }
    if (closed) context.closePath();
    else context.lineTo(pointsX[count - 1], pointsY[count - 1]);
  }

  // 让丝在两端渐隐：横向 alpha 渐变，中段满、两头 0
  function strandPaint(spec, fade) {
    var gradient = context.createLinearGradient(0, 0, width, 0);
    var solid = 'rgba(' + spec.rgb + ',1)';
    var clear = 'rgba(' + spec.rgb + ',0)';
    var edge = Math.min(0.45, fade / Math.max(1, width));
    gradient.addColorStop(0, clear);
    gradient.addColorStop(edge, solid);
    gradient.addColorStop(1 - edge, solid);
    gradient.addColorStop(1, clear);
    return gradient;
  }

  // 交织丝：先铺同色柔光再压亮芯。底图已经是深色频谱，靠发光立住，不再压暖灰描边
  function strokeStrand(spec, paint) {
    context.save();
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = paint;
    context.shadowColor = 'rgba(' + spec.rgb + ',1)';
    context.globalAlpha = spec.alpha * 0.13;
    context.shadowBlur = spec.blur * 2;
    context.lineWidth = spec.width + 4;
    context.stroke();
    context.globalAlpha = spec.alpha * 0.34;
    context.shadowBlur = spec.blur;
    context.lineWidth = spec.width + 1.3;
    context.stroke();
    context.globalAlpha = spec.alpha;
    context.shadowBlur = spec.blur * 0.55;
    context.lineWidth = spec.width;
    context.stroke();
    context.restore();
  }

  // 条高物理：目标高于当前就瞬时抬起（attack≈1），否则按重力自由落体。
  // 重力是 OBS Waveform 那个 gravity 的等价物——比线性插值更有重量感，
  // kick 来了整排冲上去再自然落回，而不是匀速缩回去。
  function updateBars(dt, idle) {
    var span = Math.max(1, bars - 1);
    for (var bar = 0; bar < bars; bar++) {
      var position = bar / span * (bands - 1);
      var low = Math.floor(position);
      var high = Math.min(bands - 1, low + 1);
      var mix = position - low;
      var target = (raw[low] * (1 - mix) + raw[high] * mix) * autoGain * sensitivity;
      target = target > 1 ? 1 : target;
      if (idle) target = 0;

      var level = barLevel[bar];
      var velocity = barVel[bar];
      if (target >= level) {
        level = target;
        velocity = 0;
      } else {
        velocity += gravity * 9 * dt;
        level -= velocity * dt;
        if (level < target) {
          level = target;
          velocity = 0;
        }
      }
      barLevel[bar] = level;
      barVel[bar] = velocity;
    }
  }

  // 底部对齐密条：条宽 = 间距 /(1+gap)，gap 默认 1/3 条宽；
  // 条往上有柔和渐隐顶，底下接 34% 条高的倒影，基线处压四条交织丝。
  function drawBars(time) {
    var baseline = height * 0.74;
    var ceiling = height * 0.60;
    var pad = width * EDGE_PAD;
    var spacing = (width - pad * 2) / Math.max(1, bars);
    var barWidth = Math.max(1, spacing / (1 + gap));
    var floor = height * 0.05;
    var last = Math.max(1, bars - 1);
    var punch = beatPulse * height * 0.055;
    var room = Math.max(8, height - baseline - 2);

    for (var bar = 0; bar < bars; bar++) {
      var level = barLevel[bar];
      var breathe = floor * (0.78 + 0.22 * Math.sin(time * 0.0009 + bar * 0.27));
      var size = Math.min(height * 0.78, breathe + ceiling * level + punch);
      var x = pad + bar * spacing + (spacing - barWidth) * 0.5;
      var channels = paletteAt(bar / last);

      var gradient = context.createLinearGradient(0, baseline - size, 0, baseline);
      gradient.addColorStop(0, 'rgba(' + channels + ',0.14)');
      gradient.addColorStop(0.22, 'rgba(' + channels + ',0.86)');
      gradient.addColorStop(0.62, 'rgba(' + channels + ',1)');
      gradient.addColorStop(1, 'rgba(' + channels + ',0.96)');
      context.fillStyle = gradient;
      context.fillRect(x, baseline - size, barWidth, size);

      // 倒影：条高的 51%（原 34% 的 1.5 倍），透明度按 0.75 倍压。
      // 底部留 2px 余量，够长的条到面板底就收尾，否则会在画布边缘切出一条硬边
      var depth = Math.min(size * 0.51, room);
      var reflection = context.createLinearGradient(0, baseline, 0, baseline + depth);
      reflection.addColorStop(0, 'rgba(' + channels + ',0.82)');
      reflection.addColorStop(0.30, 'rgba(' + channels + ',0.54)');
      reflection.addColorStop(0.66, 'rgba(' + channels + ',0.28)');
      reflection.addColorStop(1, 'rgba(' + channels + ',0)');
      context.fillStyle = reflection;
      context.fillRect(x, baseline, barWidth, depth);
    }

    drawStrands(time, baseline, pad);
  }

  function envelopeAt(bar) {
    var span = Math.max(1, bars - 1);
    var position = bar / span * (bands - 1);
    var low = Math.floor(position);
    var high = Math.min(bands - 1, low + 1);
    var mix = position - low;
    return clamp01((env[low] * (1 - mix) + env[high] * mix) * autoGain * sensitivity);
  }

  // 三条丝全部锚在频谱基线上，振幅/相位/速度错开，直接交织成一束；
  // 不再像以前那样按 1.8%/5.8%/9.8%/13.8% 屏高分层悬空。
  function drawStrands(time, baseline, pad) {
    var count = 128;
    var step = 1 / (count - 1);
    var punch = beatPulse * 0.05;
    // 整体抬高 6‰ 屏高：交织带压在条的底边上，不会掉到倒影区被浅底图吃掉
    var anchor = baseline - height * 0.006;
    for (var index = 0; index < strands.length; index++) {
      var spec = strands[index];
      for (var point = 0; point < count; point++) {
        var across = point * step;
        var level = envelopeAt(Math.floor(across * (bars - 1)));
        var breathe = 0.55 + 0.45 * Math.sin(time * 0.0012 + spec.phase);
        var travel = Math.sin(across * 4.2 - time * spec.speed * 0.55 + spec.phase * 0.7);
        var drift = Math.sin(across * 9.5 + time * spec.speed + spec.phase);
        var ripple = Math.sin(across * 23 - time * spec.speed * 2.4 + spec.phase * 1.3);
        pointsX[point] = across * width;
        pointsY[point] = anchor - height * spec.amp * (
          travel * (0.010 + level * 0.018) +
          drift * (0.013 + level * 0.052) * breathe +
          ripple * (0.004 + level * 0.016) +
          punch * (1 - across * 0.6) * (0.4 + level)
        );
      }
      trace(count, false);
      strokeStrand(spec, strandPaint(spec, pad));
    }
  }

  var draw = { bars: drawBars };

  // 未接宿主时的兜底波形：让直接双击 index.html 也能看到东西在动
  function synthesize(time) {
    var phase = time * 0.0022;
    for (var index = 0; index < bands; index++) {
      var level = 0.34 + 0.30 * Math.sin(phase + index * 0.21) * Math.sin(phase * 0.37 + index * 0.07);
      var hat = Math.sin(phase * 3.1 + index * 0.55) * 0.10;
      raw[index] = clamp01(level + hat + 0.05);
    }
  }

  function animate(time) {
    // 先判可见性：cancel 之后即使已排队的那一帧仍会执行，这里直接让循环停下
    if (!visible || paused) { frame = null; return; }
    frame = window.requestAnimationFrame(animate);
    if (time - lastFrame < frameInterval - 0.25 || !width || !height) return;
    var dt = Math.min(0.05, Math.max(0.008, (time - lastFrame) / 1000));
    lastFrame = time;

    var silence = time - lastSound > 1500;
    if (!registered && !builtinActive) {
      synthesize(time);
      analyze(dt);
      silence = false;
    }

    // 重拍脉冲按帧衰减
    beatPulse *= Math.exp(-dt * 3.4);

    updateBars(dt, silence);
    context.clearRect(0, 0, width, height);
    draw[style](time, dt);
  }

  function updateAnimation() {
    if (visible && !paused && context) {
      if (!frame) {
        resize();
        frame = window.requestAnimationFrame(animate);
      }
    } else {
      if (frame) window.cancelAnimationFrame(frame);
      frame = null;
    }
  }

  function destroy() {
    visible = false;
    updateAnimation();
    if (context) window.removeEventListener('resize', resize);
    context = null;
  }

  ET.audio = {
    init: function (options) {
      destroy();
      canvas = options.canvas;
      context = canvas.getContext('2d');
      if (!context) return;
      style = options.style;
      sensitivity = options.sensitivity;
      bars = options.bars || 96;
      gap = options.gap === undefined ? gap : options.gap;
      brightness = options.brightness === undefined ? brightness : options.brightness;
      gravity = options.gravity === undefined ? gravity : options.gravity;
      if (palettes[options.palette]) paletteName = options.palette;
      updatePalette();
      visible = true;
      paused = false;
      raw.fill(0);
      prev.fill(0);
      env.fill(0);
      barLevel.fill(0);
      barVel.fill(0);
      adaptMean.fill(0);
      adaptDev.fill(0);
      cooldown.fill(0);
      warmFrames = 0;
      loudness = 0;
      autoGain = 1;
      beatPulse = 0;
      lastFeed = 0;
      lastSound = -Infinity;
      this.setPosition(options.position);
      // WE 的宿主全局有时晚到，隔一会儿再试两次
      registerAudio();
      window.setTimeout(registerAudio, 500);
      window.setTimeout(registerAudio, 1500);
      window.addEventListener('resize', resize);
      updateAnimation();
    },
    setStyle: function (value) {
      if (style === value || !draw[value]) return;
      style = value;
      if (visible && context) resize();
    },
    setPosition: function (value) { ET.bus.emit('audio-position', value); },
    setSensitivity: function (value) { sensitivity = value; },
    setBars: function (value) { bars = value; },
    setGap: function (value) { gap = value; },
    setBrightness: function (value) { brightness = value; updatePalette(); },
    setGravity: function (value) { gravity = value; },
    setPalette: function (value) {
      if (!palettes[value]) return;
      paletteName = value;
      updatePalette();
    },
    setVisible: function (value) { visible = value; updateAnimation(); },
    setPaused: function (value) { paused = value; updateAnimation(); },
    feedBuiltin: feedBuiltin,
    setBuiltinActive: setBuiltinActive,
    // 调试用：读内核当前状态，生产逻辑不依赖它
    debugState: function () {
      return {
        registered: registered, kick: kick, clap: clap, hiHat: hiHat, beat: beat,
        bass: bass, mid: mid, treble: treble, autoGain: autoGain,
        level: barLevel[0], velocity: barVel[0], pulse: beatPulse
      };
    },
    destroy: destroy
  };
})(window);
