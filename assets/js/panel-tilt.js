(function (window, document) {
  'use strict';

  var ET = window.ET;
  var panels = [];
  var frame = null;
  var pointerX;
  var pointerY;
  var paused = false;
  var baseAngle = 3;
  // 全局倍率，由 setSensitivity 写入，对应配置键 tilt_sensitivity_x / tilt_sensitivity_y
  var sensX = 1;
  var sensY = 1;

  function tilt(panel, x, y) {
    panel.style.setProperty('--panel-tilt-x', x + 'deg');
    panel.style.setProperty('--panel-tilt-y', y + 'deg');
  }

  function update() {
    frame = null;
    if (paused) return;
    var fullTiltDistance = Math.min(window.innerWidth, window.innerHeight) * 0.38;
    panels.forEach(function (part) {
      if (part.panel.hidden) return;
      var box = part.mount.getBoundingClientRect();
      var dx = pointerX - (box.left + box.width / 2);
      var dy = pointerY - (box.top + box.height / 2);
      var distance = Math.max(1, fullTiltDistance, Math.hypot(dx, dy));
      var angleX = (baseAngle * part.sensitivity * sensX) / distance;
      var angleY = (baseAngle * part.sensitivity * sensY) / distance;
      tilt(part.panel, -dy * angleY, dx * angleX);
    });
  }

  function follow(event) {
    if (paused || panels.every(function (part) { return part.panel.hidden; })) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (frame === null) frame = window.requestAnimationFrame(update);
  }

  function reset() {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    panels.forEach(function (part) { tilt(part.panel, 0, 0); });
  }

  ET.panelTilt = {
    init: function (parts) {
      reset();
      paused = false;
      panels = parts;
      document.addEventListener('mousemove', follow, { passive: true });
      document.addEventListener('mouseleave', reset);
      window.addEventListener('blur', reset);
      window.addEventListener('resize', reset);
    },
    setPaused: function (value) {
      paused = value;
      if (paused) reset();
    },
    setSensitivity: function (x, y) {
      sensX = x;
      sensY = y;
    },
    reset: function (panel) { tilt(panel, 0, 0); }
  };
})(window, document);
