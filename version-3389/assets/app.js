(function () {
    'use strict';

    function ready(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback);
        } else {
            callback();
        }
    }

    function initMobileMenu() {
        var button = document.querySelector('[data-mobile-menu-button]');
        var nav = document.querySelector('[data-mobile-nav]');
        if (!button || !nav) {
            return;
        }

        button.addEventListener('click', function () {
            nav.classList.toggle('is-open');
            document.body.classList.toggle('menu-open', nav.classList.contains('is-open'));
        });
    }

    function initHeroSlider() {
        var slider = document.querySelector('[data-hero-slider]');
        if (!slider) {
            return;
        }

        var slides = Array.prototype.slice.call(slider.querySelectorAll('[data-hero-slide]'));
        var dots = Array.prototype.slice.call(slider.querySelectorAll('[data-hero-dot]'));
        if (slides.length <= 1) {
            return;
        }

        var current = 0;
        var timer = null;

        function show(index) {
            current = (index + slides.length) % slides.length;
            slides.forEach(function (slide, slideIndex) {
                slide.classList.toggle('is-active', slideIndex === current);
            });
            dots.forEach(function (dot, dotIndex) {
                dot.classList.toggle('is-active', dotIndex === current);
                dot.setAttribute('aria-current', dotIndex === current ? 'true' : 'false');
            });
        }

        function start() {
            stop();
            timer = window.setInterval(function () {
                show(current + 1);
            }, 5200);
        }

        function stop() {
            if (timer) {
                window.clearInterval(timer);
                timer = null;
            }
        }

        dots.forEach(function (dot, index) {
            dot.addEventListener('click', function () {
                show(index);
                start();
            });
        });

        slider.addEventListener('mouseenter', stop);
        slider.addEventListener('mouseleave', start);
        show(0);
        start();
    }

    function initCardFilters() {
        var filterRoot = document.querySelector('[data-filter-root]');
        if (!filterRoot) {
            return;
        }

        var input = filterRoot.querySelector('[data-filter-input]');
        var yearSelect = filterRoot.querySelector('[data-filter-year]');
        var typeSelect = filterRoot.querySelector('[data-filter-type]');
        var cards = Array.prototype.slice.call(document.querySelectorAll('[data-movie-card]'));
        var emptyState = document.querySelector('[data-empty-state]');
        var countTarget = document.querySelector('[data-visible-count]');

        function normalize(value) {
            return String(value || '').toLowerCase().trim();
        }

        function apply() {
            var keyword = normalize(input && input.value);
            var year = yearSelect ? yearSelect.value : '';
            var type = typeSelect ? typeSelect.value : '';
            var visible = 0;

            cards.forEach(function (card) {
                var text = normalize(card.dataset.title + ' ' + card.dataset.meta + ' ' + card.dataset.category);
                var cardYear = card.querySelector('.movie-meta-row span');
                var yearText = cardYear ? cardYear.textContent.trim() : '';
                var meta = card.dataset.meta || '';
                var matchesKeyword = !keyword || text.indexOf(keyword) !== -1;
                var matchesYear = !year || yearText === year;
                var matchesType = !type || meta.indexOf(type) !== -1;
                var shouldShow = matchesKeyword && matchesYear && matchesType;

                card.style.display = shouldShow ? '' : 'none';
                if (shouldShow) {
                    visible += 1;
                }
            });

            if (emptyState) {
                emptyState.style.display = visible === 0 ? 'block' : 'none';
            }
            if (countTarget) {
                countTarget.textContent = visible;
            }
        }

        [input, yearSelect, typeSelect].forEach(function (element) {
            if (element) {
                element.addEventListener('input', apply);
                element.addEventListener('change', apply);
            }
        });

        apply();
    }

    function loadHlsLibrary() {
        if (window.Hls) {
            return Promise.resolve(window.Hls);
        }

        return new Promise(function (resolve, reject) {
            var existing = document.querySelector('script[data-hls-loader]');
            if (existing) {
                existing.addEventListener('load', function () {
                    resolve(window.Hls);
                });
                existing.addEventListener('error', reject);
                return;
            }

            var script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js';
            script.async = true;
            script.defer = true;
            script.dataset.hlsLoader = 'true';
            script.onload = function () {
                resolve(window.Hls);
            };
            script.onerror = function () {
                reject(new Error('HLS 播放库加载失败'));
            };
            document.head.appendChild(script);
        });
    }

    function initPlayers() {
        var shells = Array.prototype.slice.call(document.querySelectorAll('[data-video-src]'));
        shells.forEach(function (shell) {
            var video = shell.querySelector('video');
            var button = shell.querySelector('[data-play-button]');
            var message = document.querySelector('[data-player-message]');
            var source = shell.dataset.videoSrc;
            var initialized = false;

            if (!video || !source) {
                return;
            }

            function setMessage(text) {
                if (message) {
                    message.textContent = text;
                }
            }

            function playNative() {
                video.src = source;
                video.play().catch(function () {
                    setMessage('浏览器阻止了自动播放，请再次点击播放器播放。');
                });
            }

            function playWithHls(Hls) {
                var hls = new Hls({
                    enableWorker: true,
                    lowLatencyMode: false,
                    backBufferLength: 90
                });

                hls.loadSource(source);
                hls.attachMedia(video);
                hls.on(Hls.Events.MANIFEST_PARSED, function () {
                    video.play().catch(function () {
                        setMessage('视频源已加载，请点击播放器继续播放。');
                    });
                });
                hls.on(Hls.Events.ERROR, function (_, data) {
                    if (data && data.fatal) {
                        setMessage('当前播放源暂时无法播放，请刷新后重试。');
                    }
                });
                shell._hls = hls;
            }

            function startPlayback() {
                shell.classList.add('is-playing');
                setMessage('正在加载高清播放源...');

                if (initialized) {
                    video.play();
                    return;
                }
                initialized = true;

                if (video.canPlayType('application/vnd.apple.mpegurl')) {
                    playNative();
                    setMessage('已使用浏览器原生 HLS 播放能力。');
                    return;
                }

                loadHlsLibrary()
                    .then(function (Hls) {
                        if (Hls && Hls.isSupported()) {
                            playWithHls(Hls);
                            setMessage('HLS 播放器已初始化，正在播放。');
                        } else {
                            playNative();
                            setMessage('已尝试使用原生视频播放。');
                        }
                    })
                    .catch(function () {
                        playNative();
                        setMessage('播放库加载失败，已尝试直接播放 m3u8 源。');
                    });
            }

            if (button) {
                button.addEventListener('click', startPlayback);
            }
            video.addEventListener('play', function () {
                shell.classList.add('is-playing');
            });
        });
    }

    function initSearchPage() {
        var root = document.querySelector('[data-search-page]');
        if (!root || !window.MOVIE_SEARCH_INDEX) {
            return;
        }

        var input = root.querySelector('[data-search-page-input]');
        var results = root.querySelector('[data-search-results]');
        var count = root.querySelector('[data-search-count]');
        var params = new URLSearchParams(window.location.search);
        var initialQuery = params.get('q') || '';

        if (input) {
            input.value = initialQuery;
        }

        function normalize(value) {
            return String(value || '').toLowerCase().trim();
        }

        function coverPath(movie) {
            return './' + movie.cover + '.jpg';
        }

        function escapeHtml(value) {
            return String(value || '').replace(/[&<>"']/g, function (char) {
                return {
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#39;'
                }[char];
            });
        }

        function render(items) {
            if (!results) {
                return;
            }

            if (!items.length) {
                results.innerHTML = '<div class="empty-state" style="display:block;">没有找到匹配影片，请尝试更换关键词。</div>';
                if (count) {
                    count.textContent = '0';
                }
                return;
            }

            results.innerHTML = items.slice(0, 120).map(function (movie) {
                return [
                    '<article class="movie-card">',
                    '  <a class="poster" href="movies/' + movie.file + '">',
                    '    <img src="' + coverPath(movie) + '" alt="' + escapeHtml(movie.title) + '" loading="lazy">',
                    '    <span class="duration">' + escapeHtml(movie.duration) + '</span>',
                    '    <span class="play-mark">▶</span>',
                    '  </a>',
                    '  <div class="movie-card-body">',
                    '    <div class="movie-meta-row"><span>' + escapeHtml(movie.year) + '</span><span>' + escapeHtml(movie.region) + '</span><span>' + escapeHtml(movie.category) + '</span></div>',
                    '    <h3><a href="movies/' + movie.file + '">' + escapeHtml(movie.title) + '</a></h3>',
                    '    <p>' + escapeHtml(movie.description) + '</p>',
                    '    <div class="tag-row"><span>' + escapeHtml(movie.type) + '</span><span>' + escapeHtml(movie.genre) + '</span></div>',
                    '  </div>',
                    '</article>'
                ].join('');
            }).join('');

            if (count) {
                count.textContent = String(items.length);
            }
        }

        function apply() {
            var query = normalize(input && input.value);
            var items = window.MOVIE_SEARCH_INDEX.filter(function (movie) {
                var text = normalize([
                    movie.title,
                    movie.region,
                    movie.type,
                    movie.genre,
                    movie.category,
                    movie.description,
                    movie.tags
                ].join(' '));
                return !query || text.indexOf(query) !== -1;
            });
            render(items);
        }

        if (input) {
            input.addEventListener('input', apply);
        }
        apply();
    }

    ready(function () {
        initMobileMenu();
        initHeroSlider();
        initCardFilters();
        initPlayers();
        initSearchPage();
    });
}());
