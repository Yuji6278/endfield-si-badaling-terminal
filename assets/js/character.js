(function (window) {
  'use strict';

  var ET = window.ET;
  var DEFAULT_POSTER = 'assets/image/shi_poster.jpg';
  var DEFAULT_VIDEOS = [
    'assets/video/bg.webm',
    'assets/video/bg.mp4',
    'assets/video/shi_base.webm',
    'assets/video/shi_base.mp4'
  ];

  var container;
  var video;
  var image;
  var slot;
  var type = 'video';
  var paused = false;
  var wantPlay = false;
  var customVideoPath = '';
  var customImagePath = '';
  var videoCandidates = [];
  var videoIndex = 0;
  var videoReady = false;
  var loadSeq = 0;
  var imageCandidates = [];
  var imageIndex = 0;

  function toUrls(path) {
    if (ET.media && ET.media.toUrls) return ET.media.toUrls(path);
    return path ? [path] : [];
  }

  function applyImageSource() {
    if (!image) return;
    imageCandidates = toUrls(customImagePath);
    if (imageCandidates.indexOf(DEFAULT_POSTER) === -1) imageCandidates.push(DEFAULT_POSTER);
    imageIndex = 0;
    tryNextImage();
  }

  function tryNextImage() {
    if (!image || imageIndex >= imageCandidates.length) return;
    var url = imageCandidates[imageIndex++];
    if (image.getAttribute('src') !== url) image.src = url;
    if (video) video.poster = url;
    if (container) container.style.backgroundImage = 'url("' + url.replace(/"/g, '\\"') + '")';
  }

  function syncVisibility() {
    if (!video || !image || !slot) return;
    slot.hidden = type !== 'live2d';
    image.hidden = type === 'live2d';
    // 加载视频期间保持 video 非 display:none（仅用 opacity:0 遮罩），
    // 防止 Chromium 懒解码挂起导致 loadeddata 永不触发；仅在非视频模式或候选全部失败时隐藏。
    var keepVideoElement = type === 'video' && (videoReady || videoIndex <= videoCandidates.length && videoCandidates.length > 0);
    video.hidden = !keepVideoElement;
    video.dataset.ready = String(type === 'video' && videoReady);
  }

  function play() {
    paused = false;
    wantPlay = true;
    if (!video || type !== 'video' || video.hidden) return;
    var attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(function () {});
  }

  function pause() {
    paused = true;
    wantPlay = false;
    if (video) video.pause();
  }

  // WE 的 CEF 偶发把视频停在 paused（激活切换、解码抖动），补一个自愈心跳。
  function keepAlive() {
    if (!wantPlay || !video || type !== 'video' || !videoReady || video.hidden || video.error) return;
    if (video.paused) {
      var attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    }
  }

  function buildVideoCandidates() {
    var list = [];
    var customUrls = toUrls(customVideoPath);
    for (var c = 0; c < customUrls.length; c++) {
      if (list.indexOf(customUrls[c]) === -1) list.push(customUrls[c]);
    }
    for (var i = 0; i < DEFAULT_VIDEOS.length; i++) {
      if (list.indexOf(DEFAULT_VIDEOS[i]) === -1) list.push(DEFAULT_VIDEOS[i]);
    }
    return list;
  }

  function tryNextVideo(seq) {
    if (seq !== loadSeq || !video) return;
    if (videoIndex >= videoCandidates.length) {
      videoReady = false;
      videoCandidates = [];
      video.pause();
      video.removeAttribute('src');
      syncVisibility();
      return;
    }
    var candidate = videoCandidates[videoIndex++];
    videoReady = false;
    syncVisibility();
    video.src = candidate;
    video.load();
    if (!paused) {
      var attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    }
  }

  function reloadVideo() {
    loadSeq++;
    videoReady = false;
    if (!video) return;
    video.pause();
    if (type !== 'video') {
      videoCandidates = [];
      video.removeAttribute('src');
      syncVisibility();
      return;
    }
    videoCandidates = buildVideoCandidates();
    videoIndex = 0;
    tryNextVideo(loadSeq);
  }

  function markReady() {
    if (type !== 'video') return;
    videoReady = true;
    syncVisibility();
    if (!paused) play();
  }

  function setType(value) {
    var next = value || 'video';
    var changed = type !== next;
    type = next;
    if (type === 'live2d') {
      console.warn('[character] live2d runtime 未接入');
    }
    if (type === 'video') {
      if (changed || !videoReady) reloadVideo();
      else {
        syncVisibility();
        if (!paused) play();
      }
    } else {
      loadSeq++;
      videoReady = false;
      videoCandidates = [];
      if (video) video.pause();
      syncVisibility();
    }
  }

  ET.character = {
    init: function (options) {
      container = options.container;
      video = container.querySelector('video');
      image = container.querySelector('img');
      slot = container.querySelector('#slot-character');

      image.addEventListener('error', tryNextImage);

      video.addEventListener('error', function () {
        if (type === 'video') tryNextVideo(loadSeq);
      });
      video.addEventListener('loadeddata', markReady);
      video.addEventListener('canplay', markReady);

      window.setInterval(keepAlive, 2000);

      customVideoPath = options.videoSrc || '';
      customImagePath = options.imageSrc || '';
      applyImageSource();
      this.setScale(options.scale == null ? 1 : options.scale);
      this.setOffset(options.offsetX || 0);
      this.setCharacter('si');
      type = options.type || 'video';
      if (type === 'video') reloadVideo();
      else syncVisibility();
    },
    setType: setType,
    setVideoSource: function (path) {
      var next = typeof path === 'string' ? path.trim() : '';
      if (next === customVideoPath) return;
      customVideoPath = next;
      if (type === 'video') reloadVideo();
    },
    setImageSource: function (path) {
      var next = typeof path === 'string' ? path.trim() : '';
      if (next === customImagePath) return;
      customImagePath = next;
      applyImageSource();
    },
    setCharacter: function (id) {
      if (id === 'si' || id === 'zhuang' || id === 'perlica') container.dataset.character = id;
    },
    play: play,
    pause: pause,
    setScale: function (value) { container.style.setProperty('--media-scale', value); },
    setOffset: function (value) { container.style.setProperty('--media-offset', value + '%'); }
  };
})(window);
