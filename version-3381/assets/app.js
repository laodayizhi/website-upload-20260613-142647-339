(function () {
  function all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function text(value) {
    return String(value || '').toLowerCase().trim();
  }

  all('img').forEach(function (img) {
    img.addEventListener('error', function () {
      img.classList.add('image-miss');
    });
  });

  var menuButton = document.querySelector('[data-menu-toggle]');
  var mobilePanel = document.querySelector('[data-mobile-panel]');
  if (menuButton && mobilePanel) {
    menuButton.addEventListener('click', function () {
      mobilePanel.classList.toggle('open');
    });
  }

  all('[data-hero]').forEach(function (hero) {
    var slides = all('[data-hero-slide]', hero);
    var dots = all('[data-hero-dot]', hero);
    var prev = hero.querySelector('[data-hero-prev]');
    var next = hero.querySelector('[data-hero-next]');
    var index = 0;
    var timer = null;

    function show(nextIndex) {
      if (!slides.length) {
        return;
      }
      index = (nextIndex + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        slide.classList.toggle('active', i === index);
      });
      dots.forEach(function (dot, i) {
        dot.classList.toggle('active', i === index);
      });
    }

    function start() {
      window.clearInterval(timer);
      timer = window.setInterval(function () {
        show(index + 1);
      }, 5200);
    }

    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () {
        show(i);
        start();
      });
    });

    if (prev) {
      prev.addEventListener('click', function () {
        show(index - 1);
        start();
      });
    }

    if (next) {
      next.addEventListener('click', function () {
        show(index + 1);
        start();
      });
    }

    show(0);
    start();
  });

  function applyCardFilters(root) {
    var list = root.querySelector('[data-filterable]');
    if (!list) {
      return;
    }
    var cards = all('.movie-card', list);
    var keyword = text((root.querySelector('[data-filter-keyword]') || {}).value);
    var year = text((root.querySelector('[data-filter-year]') || {}).value);
    var type = text((root.querySelector('[data-filter-type]') || {}).value);
    var region = text((root.querySelector('[data-filter-region]') || {}).value);
    var visible = 0;

    cards.forEach(function (card) {
      var body = [card.dataset.title, card.dataset.tags, card.dataset.year, card.dataset.type, card.dataset.region].join(' ').toLowerCase();
      var ok = true;
      if (keyword && body.indexOf(keyword) === -1) {
        ok = false;
      }
      if (year && text(card.dataset.year) !== year) {
        ok = false;
      }
      if (type && text(card.dataset.type) !== type) {
        ok = false;
      }
      if (region && text(card.dataset.region).indexOf(region) === -1) {
        ok = false;
      }
      card.classList.toggle('hidden-card', !ok);
      if (ok) {
        visible += 1;
      }
    });

    var result = root.querySelector('[data-result-text]');
    if (result) {
      result.textContent = visible ? '当前显示 ' + visible + ' 部影片' : '没有匹配的影片';
    }
  }

  all('[data-filter-scope]').forEach(function (scope) {
    all('[data-filter-keyword], [data-filter-year], [data-filter-type], [data-filter-region]', scope).forEach(function (control) {
      control.addEventListener('input', function () {
        applyCardFilters(scope);
      });
      control.addEventListener('change', function () {
        applyCardFilters(scope);
      });
    });
    var reset = scope.querySelector('[data-filter-reset]');
    if (reset) {
      reset.addEventListener('click', function () {
        all('input, select', scope).forEach(function (control) {
          control.value = '';
        });
        applyCardFilters(scope);
      });
    }
    applyCardFilters(scope);
  });

  var searchInput = document.querySelector('[data-page-search]');
  if (searchInput) {
    var params = new URLSearchParams(window.location.search);
    var q = params.get('q') || '';
    if (q) {
      searchInput.value = q;
    }
    var searchScope = document.querySelector('[data-filter-scope]');
    if (searchScope) {
      applyCardFilters(searchScope);
    }
  }

  function loadHls(callback) {
    if (window.Hls) {
      callback();
      return;
    }
    var existing = document.querySelector('script[data-hls-loader]');
    if (existing) {
      existing.addEventListener('load', callback, { once: true });
      return;
    }
    var script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';
    script.async = true;
    script.dataset.hlsLoader = '1';
    script.addEventListener('load', callback, { once: true });
    document.head.appendChild(script);
  }

  all('[data-player]').forEach(function (box) {
    var frame = box.querySelector('.player-frame');
    var video = box.querySelector('video');
    var button = box.querySelector('[data-play-button]');
    var message = box.querySelector('[data-player-message]');
    var stream = box.getAttribute('data-play');
    var started = false;
    var hlsInstance = null;

    function setMessage(value) {
      if (message) {
        message.textContent = value || '';
      }
    }

    function begin() {
      if (!video || !stream) {
        setMessage('暂时无法加载播放，请稍后再试');
        return;
      }
      if (started) {
        video.play();
        return;
      }
      started = true;
      setMessage('正在连接播放线路');

      function playNative() {
        video.src = stream;
        video.play().then(function () {
          frame.classList.add('playing');
          setMessage('');
        }).catch(function () {
          setMessage('请再次点击播放');
        });
      }

      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        playNative();
        return;
      }

      loadHls(function () {
        if (window.Hls && window.Hls.isSupported()) {
          hlsInstance = new window.Hls({ enableWorker: true, lowLatencyMode: true });
          hlsInstance.loadSource(stream);
          hlsInstance.attachMedia(video);
          hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, function () {
            video.play().then(function () {
              frame.classList.add('playing');
              setMessage('');
            }).catch(function () {
              setMessage('请再次点击播放');
            });
          });
          hlsInstance.on(window.Hls.Events.ERROR, function (event, data) {
            if (data && data.fatal) {
              setMessage('播放线路连接失败，请稍后再试');
              if (hlsInstance) {
                hlsInstance.destroy();
                hlsInstance = null;
              }
              started = false;
              frame.classList.remove('playing');
            }
          });
        } else {
          setMessage('此浏览器暂不支持该播放线路');
          started = false;
        }
      });
    }

    if (button) {
      button.addEventListener('click', function (event) {
        event.preventDefault();
        begin();
      });
    }

    if (frame) {
      frame.addEventListener('click', function (event) {
        if (event.target === video) {
          return;
        }
        begin();
      });
    }
  });
})();
