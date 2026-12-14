(function (window) {
  'use strict';

  var ET = window.ET = window.ET || {};
  var storeName = 'settings';
  var connection;

  function openDatabase() {
    if (!connection) {
      connection = new Promise(function (resolve, reject) {
        var request = window.indexedDB.open('endfield-si-badaling-terminal', 1);
        request.onupgradeneeded = function () {
          request.result.createObjectStore(storeName);
        };
        request.onsuccess = function () {
          var database = request.result;
          database.onversionchange = function () {
            database.close();
            connection = null;
          };
          resolve(database);
        };
        request.onerror = function () { reject(request.error); };
        request.onblocked = function () { reject(new Error('IndexedDB 被旧页面占用')); };
      }).catch(function (error) {
        connection = null;
        throw error;
      });
    }
    return connection;
  }

  function run(mode, operation, fallback) {
    return openDatabase().then(function (database) {
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(storeName, mode);
        var request = operation(transaction.objectStore(storeName));
        transaction.oncomplete = function () {
          if (mode === 'readwrite') {
            resolve(true);
          } else {
            resolve(request.result === undefined ? fallback : request.result);
          }
        };
        transaction.onabort = function () { reject(transaction.error); };
      });
    }).catch(function () { return fallback; });
  }

  // Wallpaper Engine 的 webwallpaper64 会通过 cef_uriencode 将 file 属性的整段路径编码
  // （例如 "D%3A%2FUsers%2F..."），需先 decodeURIComponent 还原盘符再拼 file:/// URL。
  function toMediaUrls(rawPath) {
    if (typeof rawPath !== 'string') return [];
    var trimmed = rawPath.trim();
    if (!trimmed) return [];
    if (/^(?:https?:|blob:|data:)/i.test(trimmed)) return [trimmed];
    if (/^file:\/\//i.test(trimmed)) {
      return [trimmed.replace(/#/g, '%23').replace(/\?/g, '%3F')];
    }

    var decoded = trimmed;
    if (/%[0-9a-fA-F]{2}/.test(trimmed)) {
      try { decoded = decodeURIComponent(trimmed); } catch (error) {}
    }

    var normalized = decoded.replace(/\\/g, '/');
    if (/^[a-zA-Z]:\//.test(normalized)) {
      var list = [];
      var parts = normalized.split('/');
      var drive = parts.shift();
      // 1) 分段百分号编码版（保留盘符 D: 与斜杠 /，安全转义中文、空格、#、?）
      var encoded = 'file:///' + drive + '/' + parts.map(function (segment) {
        return encodeURIComponent(segment);
      }).join('/');
      list.push(encoded);
      // 2) 直接拼接版兜底（仅转义 # / ?）
      var direct = 'file:///' + normalized.replace(/#/g, '%23').replace(/\?/g, '%3F');
      if (list.indexOf(direct) === -1) list.push(direct);
      return list;
    }

    return [normalized];
  }

  ET.media = {
    toUrls: toMediaUrls,
    toUrl: function (rawPath) {
      var urls = toMediaUrls(rawPath);
      return urls.length ? urls[0] : '';
    }
  };

  ET.storage = {
    get: function (key, fallback) {
      return run('readonly', function (store) { return store.get(key); }, fallback);
    },
    set: function (key, value) {
      return run('readwrite', function (store) { return store.put(value, key); }, false);
    },
    del: function (key) {
      return run('readwrite', function (store) { return store.delete(key); }, false);
    },
    clearAll: function () {
      return run('readwrite', function (store) { return store.clear(); }, false);
    }
  };
})(window);
