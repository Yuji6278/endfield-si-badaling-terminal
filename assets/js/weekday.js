(function (window, document) {
  'use strict';

  var ET = window.ET;
  var namespace = 'http://www.w3.org/2000/svg';
  var glyphs = {
    A: [100, 'M48 0H52L100 100H81L41 16ZM36 26L45 45L20 100H0Z'],
    D: [88, 'M0 0H36C66 0 88 21 88 50S66 100 36 100H0L17 84H36C57 84 71 69 71 50S57 16 36 16H18Z'],
    E: [66, 'M0 0H64V16H17V84H66V100H0ZM25 40H55V56H25Z'],
    F: [67, 'M0 0H67V16H17V41H58V57H17V100H0Z'],
    H: [82, 'M0 0H18V100H0ZM64 0H82V100H64V56H26V40H64Z'],
    I: [18, 'M0 0H18V30L0 56ZM18 43V100H0V68Z'],
    M: [98, 'M0 0H3L49 47L95 0H98V100H80V39L49 71L0 22ZM0 33L18 51V100H0Z'],
    N: [84, 'M0 0H3L67 63V0H84V100H81L0 22ZM0 33L17 51V100H0Z'],
    O: [100, 'M46 0C20 2 0 23 0 50S20 98 46 100V84C29 82 17 67 17 50S29 18 46 16ZM54 0C80 2 100 23 100 50S80 98 54 100V84C71 82 83 67 83 50S71 18 54 16Z'],
    R: [85, 'M0 0H46C68 0 78 13 78 32S68 63 46 63H24V100H7V47H46C56 47 61 41 61 32S56 16 46 16H19ZM48 71H67L85 100H64Z'],
    S: [75, 'M35 0C18 1 6 13 6 28C6 47 23 52 44 59C54 63 58 68 58 76C58 81 53 85 43 85V100C63 98 75 86 75 74C75 55 58 48 39 42C25 37 23 31 23 28C23 20 28 17 35 15ZM43 0C56 1 65 6 72 13L62 25C57 20 51 17 43 15ZM13 73C19 79 28 84 35 85V100C21 99 9 92 0 83Z'],
    T: [82, 'M0 0H82V16H0ZM32 24H50V100H32Z'],
    U: [80, 'M0 0H17V59C17 74 24 82 36 84V100C13 97 0 81 0 59ZM63 0H80V59C80 81 67 97 44 100V84C56 82 63 74 63 59Z'],
    W: [130, 'M0 0H17L39 61L51 31L60 50L39 100H35ZM65 0H69L102 83L96 100H91L57 19ZM112 0H130L104 68L95 50Z'],
    Y: [97, 'M0 0H21L57 55V100H39V56ZM77 0H97L65 46L55 32Z']
  };
  var svg;
  var clip;
  var gradient;
  var fill;
  var texture;
  var day = '';
  var layout = 'horizontal';

  function sizeElement(element, width, height) {
    element.setAttribute('width', width);
    element.setAttribute('height', height);
  }

  function render() {
    if (!day || layout === 'hidden') return;
    var vertical = layout === 'vertical';
    var letters = day.split('');
    var gap = vertical ? 28 : 24;
    var wordWidth = letters.reduce(function (sum, letter) { return sum + glyphs[letter][0]; }, 0);
    var width = vertical ? Math.max.apply(null, letters.map(function (letter) { return glyphs[letter][0]; }))
      : wordWidth + gap * (letters.length - 1);
    var height = vertical ? 100 * letters.length + gap * (letters.length - 1) : 100;

    clip.textContent = '';
    var advance = 0;
    letters.forEach(function (letter, index) {
      var glyph = glyphs[letter];
      var x = vertical ? (width - glyph[0]) / 2 : advance;
      var y = vertical ? (100 + gap) * index : 0;
      var path = document.createElementNS(namespace, 'path');
      path.setAttribute('d', glyph[1]);
      path.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      clip.appendChild(path);
      advance += glyph[0] + gap;
    });

    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('aria-label', day);
    svg.style.width = width / 100 + 'em';
    svg.style.height = height / 100 + 'em';
    gradient.setAttribute('x2', vertical ? '0%' : '100%');
    gradient.setAttribute('y2', vertical ? '100%' : '0%');
    sizeElement(fill, width, height);
    sizeElement(texture, vertical ? height : width, vertical ? width : height);
    texture.setAttribute('transform', vertical ? 'translate(' + width + ' 0) rotate(90)' : '');
  }

  ET.week = {
    init: function (element) {
      svg = element;
      clip = svg.querySelector('clipPath');
      gradient = svg.querySelector('linearGradient');
      fill = svg.querySelector('rect');
      texture = svg.querySelector('image');
    },
    setDay: function (value) {
      if (day === value) return;
      day = value;
      render();
    },
    setLayout: function (value) {
      if (layout === value) return;
      layout = value;
      render();
    }
  };
})(window, document);
