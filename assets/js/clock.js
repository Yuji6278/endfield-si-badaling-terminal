(function (window) {
  'use strict';

  var ET = window.ET;
  var fields = {};
  var layouts = [];
  var format;
  var timer;
  var onWeekday;
  var lastWeekday;
  var utcOffset = 8 * 60 * 60 * 1000;
  var weekdays = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  var months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  function pad(value) { return value < 10 ? '0' + value : String(value); }

  function render() {
    var now = new Date(Date.now() + utcOffset);
    var hour24 = now.getUTCHours();
    var period = format === '12h' ? (hour24 < 12 ? 'AM' : 'PM') : '';
    var hour = pad(period ? hour24 % 12 || 12 : hour24);
    var minute = pad(now.getUTCMinutes());
    var values = {
      date: pad(now.getUTCDate()) + ' ' + months[now.getUTCMonth()] + ' ' + now.getUTCFullYear(),
      hour: hour, minute: minute,
      detail: period
    };

    Object.keys(fields).forEach(function (key) {
      var text = values[key];
      fields[key].forEach(function (element) {
        if (element.textContent !== text) element.textContent = text;
        if (element.hasAttribute('data-clock-optional')) element.hidden = !text;
      });
    });

    var weekday = weekdays[now.getUTCDay()];
    if (weekday !== lastWeekday && onWeekday) onWeekday(weekday);
    lastWeekday = weekday;
  }

  function tick() {
    render();
    timer = window.setTimeout(tick, 1000 - Date.now() % 1000);
  }

  function destroy() {
    window.clearTimeout(timer);
    fields = {};
    layouts = [];
    lastWeekday = null;
    onWeekday = null;
  }

  ET.clock = {
    init: function (options) {
      destroy();
      layouts = Array.from(options.el.querySelectorAll('[data-clock-layout]'));
      options.el.querySelectorAll('[data-clock]').forEach(function (element) {
        var key = element.dataset.clock;
        if (!fields[key]) fields[key] = [];
        fields[key].push(element);
      });
      format = options.format;
      onWeekday = options.onWeekday;
      tick();
    },
    setLayout: function (value) {
      layouts.forEach(function (layout) { layout.hidden = layout.dataset.clockLayout !== value; });
    },
    setFormat: function (value) { format = value; render(); },
    destroy: destroy
  };
})(window);
