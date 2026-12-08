/* Past Concerts section on the home page: data + player (top half),
 * then the index/card UI (bottom half). Hand-written, not part of the gulp
 * build; bump ?v= in index.html when it changes.
 *
 * MS.load()            -> Promise; fills MS.concerts (newest first) and MS.years ([{year, concerts}])
 * MS.play(id, idx)     -> play/pause/resume song idx of concert id (one song at a time)
 * MS.toggle(), MS.next(), MS.prev(), MS.stop()
 * MS.state             -> {concert, index, playing, time, duration, error}
 * MS.songsHTML(c, opts), MS.linksHTML(c, opts)  -> markup helpers
 *
 * Markup hooks (handled by delegated listeners, so layouts only render HTML):
 *   [data-song="<id>|<idx>"]   click to play; gets .playing / .paused; child [data-progress] gets width
 *   [data-concert="<id>"]      gets .has-playing while a song of that concert is current
 *   [data-ms="toggle|next|prev|stop"]  transport buttons
 *   [data-now="title|concert|time|remaining"]  text filled with current state
 *   [data-now-progress]        width set to progress
 *   [data-photo="<url>"]       opens a lightbox
 * A "ms:state" event fires on document whenever state changes.
 */
(function () {
	var AUDIO_BASE = 'https://mayfieldsingers.org/audio/';
	var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	var MS = window.MS = { concerts: [], byId: {}, years: [] };

	function esc(s) {
		return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}
	MS.esc = esc;

	function parse(p, i) {
		var m = p.playlist_name.match(/^(\d{4})\s+(.*?)(\s+Concert)?$/) || [];
		var year = p.date ? +p.date.slice(0, 4) : +(m[1] || 0);
		var season = m[2] || p.playlist_name;
		var d = p.date ? new Date(p.date + 'T12:00:00') : null;
		var id = p.folder || (p.playlist_name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_'));
		var c = {
			id: id,
			order: i,
			name: p.playlist_name,
			year: year,
			season: season,                 // Spring, Fall, Christmas, Crèche, Convocation
			seasonKey: /spring/i.test(season) ? 'spring' : /fall/i.test(season) ? 'fall' : /christmas/i.test(season) ? 'christmas' : 'special',
			isConcert: !!m[3],
			date: p.date || '',
			dateObj: d,
			dateText: d ? DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() : season + ' ' + year,
			dateShort: d ? d.getDate() + ' ' + MONTHS[d.getMonth()] : season,
			month: d ? MONTHS[d.getMonth()] : '',
			program: p.program ? '/programs/' + p.program : '',
			programIsPdf: /\.pdf$/i.test(p.program || ''),
			photo: p.photo ? '/imgs/portraits/' + p.photo : '',
			photoSmall: p.photo ? '/imgs/portraits/' + p.photo.replace(/_l\.jpg$/, '_s.jpg') : '',
			video: p.video || '',
			repertoire: p.repertoire || null,
			recordingsIn: p.recordings_in || '',
			folder: p.folder,
			songs: []
		};
		(p.songs || []).forEach(function (s) {
			if (!s.make_public) return;
			c.songs.push({ title: s.title, url: AUDIO_BASE + p.folder + '/' + encodeURIComponent(s.filename), index: c.songs.length });
		});
		c.hasAudio = c.songs.length > 0;
		return c;
	}

	MS.load = function () {
		return fetch('/audio/library.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (data) {
			MS.concerts = data.playlists.map(parse);
			MS.concerts.forEach(function (c) { MS.byId[c.id] = c; });
			var ys = {};
			MS.years = [];
			MS.concerts.forEach(function (c) {
				if (!ys[c.year]) { ys[c.year] = { year: c.year, concerts: [] }; MS.years.push(ys[c.year]); }
				ys[c.year].concerts.push(c);
			});
			MS.latestWithAudio = MS.concerts.filter(function (c) { return c.hasAudio; })[0];
			return MS;
		});
	};

	/* ---------- player ---------- */
	var audio = new Audio();
	audio.preload = 'none';
	MS.audio = audio;
	var st = MS.state = { concert: null, index: -1, playing: false, time: 0, duration: 0, error: false };

	function fmt(t) {
		if (!isFinite(t) || t < 0) t = 0;
		var s = Math.floor(t % 60);
		return Math.floor(t / 60) + ':' + (s < 10 ? '0' : '') + s;
	}
	MS.fmt = fmt;

	MS.play = function (id, idx) {
		var c = MS.byId[id];
		if (!c || !c.songs[idx]) return;
		if (st.concert === c && st.index === idx) { MS.toggle(); return; }
		st.concert = c; st.index = idx; st.time = 0; st.duration = 0; st.error = false;
		audio.src = c.songs[idx].url;
		audio.play().catch(function (e) { if (e.name !== 'AbortError') { st.error = true; render(); } });
		render();
	};
	MS.toggle = function () {
		if (!st.concert) {
			var c = MS.latestWithAudio; if (c) MS.play(c.id, 0); return;
		}
		if (audio.paused) audio.play(); else audio.pause();
	};
	MS.next = function () {
		if (st.concert && st.index + 1 < st.concert.songs.length) MS.play(st.concert.id, st.index + 1);
		else MS.stop();
	};
	MS.prev = function () {
		if (!st.concert) return;
		if (audio.currentTime > 3 || st.index === 0) { audio.currentTime = 0; return; }
		MS.play(st.concert.id, st.index - 1);
	};
	MS.stop = function () {
		audio.pause(); audio.removeAttribute('src'); audio.load();
		st.concert = null; st.index = -1; st.playing = false; st.time = 0; st.duration = 0;
		render();
	};
	MS.seek = function (frac) {
		if (st.concert && isFinite(audio.duration)) audio.currentTime = frac * audio.duration;
	};

	audio.addEventListener('play', render);
	audio.addEventListener('pause', render);
	audio.addEventListener('ended', function () { MS.next(); });
	audio.addEventListener('error', function () { if (st.concert) { st.error = true; render(); } });
	audio.addEventListener('timeupdate', progress);
	audio.addEventListener('loadedmetadata', progress);

	function key() { return st.concert ? st.concert.id + '|' + st.index : ''; }

	function render() {
		st.playing = !!st.concert && !audio.paused;
		var k = key();
		document.querySelectorAll('[data-song]').forEach(function (el) {
			var on = el.getAttribute('data-song') === k;
			el.classList.toggle('playing', on);
			el.classList.toggle('paused', on && !st.playing);
			el.setAttribute('aria-pressed', on && st.playing ? 'true' : 'false');
			if (!on) { var b = el.querySelector('[data-progress]'); if (b) b.style.width = '0'; }
		});
		document.querySelectorAll('[data-concert]').forEach(function (el) {
			el.classList.toggle('has-playing', !!st.concert && el.getAttribute('data-concert') === st.concert.id);
		});
		document.documentElement.classList.toggle('ms-active', !!st.concert);
		document.documentElement.classList.toggle('ms-playing', st.playing);
		document.querySelectorAll('[data-ms="toggle"]').forEach(function (b) { b.setAttribute('aria-label', st.playing ? 'Pause' : 'Play'); });
		document.querySelectorAll('[data-now]').forEach(function (el) {
			var w = el.getAttribute('data-now');
			var c = st.concert;
			el.textContent = !c ? '' :
				w === 'title' ? c.songs[st.index].title :
				w === 'concert' ? c.name :
				w === 'track' ? (st.index + 1) + ' / ' + c.songs.length : el.textContent;
		});
		progress();
		document.dispatchEvent(new CustomEvent('ms:state', { detail: st }));
	}
	MS.render = render;

	function progress() {
		st.time = audio.currentTime || 0;
		st.duration = audio.duration || 0;
		var pct = st.duration ? (st.time / st.duration * 100) + '%' : '0';
		var el = st.concert && document.querySelectorAll('[data-song="' + key() + '"] [data-progress]');
		if (el) el.forEach(function (b) { b.style.width = pct; });
		document.querySelectorAll('[data-now-progress]').forEach(function (b) { b.style.width = st.concert ? pct : '0'; });
		document.querySelectorAll('[data-now="time"]').forEach(function (e) { e.textContent = st.concert ? fmt(st.time) + (st.duration ? ' / ' + fmt(st.duration) : '') : ''; });
	}

	document.addEventListener('click', function (e) {
		var t = e.target.closest('[data-song],[data-ms],[data-photo]');
		if (!t) return;
		if (t.hasAttribute('data-photo')) { e.preventDefault(); MS.lightbox(t.getAttribute('data-photo')); return; }
		if (t.hasAttribute('data-song')) {
			e.preventDefault();
			var p = t.getAttribute('data-song').split('|');
			MS.play(p[0], +p[1]);
			return;
		}
		var a = t.getAttribute('data-ms');
		if (MS[a]) { e.preventDefault(); MS[a](); }
	});
	document.addEventListener('keydown', function (e) {
		if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-song][tabindex]')) { e.preventDefault(); e.target.click(); }
		if (e.key === 'Escape' && document.querySelector('.ms-lightbox.visible')) { MS.closeLightbox(); e.stopImmediatePropagation(); }
		if (e.key === 'Tab' && document.querySelector('.ms-lightbox.visible')) { e.preventDefault(); document.querySelector('.ms-lightbox-close').focus(); }
	});

	/* ---------- markup helpers ---------- */
	MS.songsHTML = function (c, opts) {
		opts = opts || {};
		return '<ol class="ms-songs ' + (opts.cls || '') + '">' + c.songs.map(function (s, i) {
			return '<li data-song="' + c.id + '|' + i + '" tabindex="0" role="button">' +
				'<span>' + esc(s.title) + '</span><i class="ms-progress" data-progress></i></li>';
		}).join('') + '</ol>';
	};

	/* opts.labels (default true), opts.only=['program','photo','video'],
	   opts.cls (extra wrapper class), opts.wrapCls (replaces "ms-links"),
	   opts.tag (wrapper, default span), opts.linkCls (default "ms-link"),
	   opts.primary (key whose link also gets class "primary") */
	MS.linksHTML = function (c, opts) {
		opts = opts || {};
		var lab = opts.labels !== false, cls = opts.linkCls || 'ms-link', tab = ', opens in a new tab';
		var defs = {
			program: c.program && { icon: 'icon-document-blank', href: c.program, label: 'Program', title: 'Program' + (c.programIsPdf ? ' (PDF)' : ''), newTab: true },
			photo: c.photo && { icon: 'icon-picture', href: c.photo, label: 'Photo', title: 'Photo' },
			video: c.video && { icon: 'icon-video', href: c.video, label: 'Video', title: 'Video', newTab: true }
		};
		var out = (opts.only || ['program', 'photo', 'video']).filter(function (k) { return defs[k]; }).map(function (k) {
			var d = defs[k], href = esc(d.href);
			return '<a class="' + cls + (k === opts.primary ? ' primary' : '') + ' ' + d.icon + '" href="' + href + '"' +
				(d.newTab ? ' target="_blank" rel="noopener" aria-label="' + d.title + tab + '"' : ' data-photo="' + href + '"') +
				' title="' + d.title + '">' + (lab ? d.label : '') + '</a>';
		});
		var tag = opts.tag || 'span';
		return out.length ? '<' + tag + ' class="' + (opts.wrapCls || 'ms-links ' + (opts.cls || '')) + '">' + out.join('') + '</' + tag + '>' : '';
	};

	MS.lightbox = function (src) {
		var lb = document.querySelector('.ms-lightbox');
		if (!lb) {
			lb = document.createElement('div');
			lb.className = 'ms-lightbox';
			lb.innerHTML = '<button class="ms-lightbox-close" aria-label="Close">&times;</button><img alt="Concert photo">';
			lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Concert photo');
			lb.addEventListener('click', function () { MS.closeLightbox(); });
			document.body.appendChild(lb);
		}
		lbReturn = document.activeElement;
		lb.querySelector('img').src = src;
		requestAnimationFrame(function () { lb.classList.add('visible'); lb.querySelector('.ms-lightbox-close').focus(); });
	};
	var lbReturn = null;
	MS.closeLightbox = function () {
		var lb = document.querySelector('.ms-lightbox');
		if (lb) lb.classList.remove('visible');
		if (lbReturn && document.contains(lbReturn)) lbReturn.focus();
		lbReturn = null;
	};

})();


/* ---------- Past Concerts UI ---------- */
MS.load().then(function () {
	var esc = MS.esc, ix = document.getElementById('ix');
	var narrow = matchMedia('(max-width: 749px)');
	var reduce = matchMedia('(prefers-reduced-motion: reduce)');
	var cur = null, opener = null;

	// Rows newest first, read left→right then down (date order).
	ix.innerHTML = MS.years.map(function (y) {
		return '<div class="ix-row" data-year="' + y.year + '"><span class="ix-y" aria-hidden="true">' + y.year + '</span><span class="ix-cs">' +
			y.concerts.slice().reverse().map(function (c) {
				return '<button class="ix-c" data-open="' + c.id + '" data-concert="' + c.id + '" aria-expanded="false" aria-controls="cd" aria-label="' +
					esc(c.name + (c.hasAudio ? '' : ', program only')) + '">' + esc(c.season) + '</button>';
			}).join('') + '</span></div>';
	}).join('');
	var rows = [].slice.call(ix.querySelectorAll('.ix-row'));

	function cols() { return narrow.matches ? 1 : 2; }
	function songCols(n) { return n <= 4 ? 'c1' : n <= 8 ? 'c2' : 'c3'; }

	// Explicit grid placement: line L sits in grid row 2L+1 and its card (when
	// open) in row 2L+2, so empty card rows collapse to nothing.
	function layout(openIdx) {
		var n = cols(), openLine = openIdx < 0 ? -1 : Math.floor(openIdx / n);
		rows.forEach(function (el, i) {
			var line = Math.floor(i / n);
			el.style.gridColumn = String(i % n + 1);
			el.style.gridRow = String(line * 2 + 1);
			el.classList.toggle('pair-open', line === openLine);
		});
		return openLine;
	}

	// Same action set on every card: Program (filled, the main thing to read),
	// then Photo and Video as outline buttons of the same shape.
	function actionsHTML(c) { return MS.linksHTML(c, { tag: 'div', wrapCls: 'cd-acts', linkCls: 'cd-act', primary: 'program' }); }

	function cardHTML(c) {
		var head = '<div class="cd-head"><div><h3 id="cd-title" tabindex="-1">' + esc(c.name) + '</h3><time' + (c.date ? ' datetime="' + c.date + '"' : '') + '>' + c.dateText + '</time></div>';
		var top = head + actionsHTML(c) + '<button class="cd-close" data-close aria-label="Close ' + esc(c.name) + '">&times;</button></div>';
		if (c.hasAudio) return top + MS.songsHTML(c, { cls: songCols(c.songs.length) });
		var other = c.recordingsIn && MS.byId[c.recordingsIn];
		var rep = c.repertoire || [];
		var note = other
			? '<p class="cd-note link"><i class="icon-play" aria-hidden="true"></i><span>All of these were recorded a week later: <a href="#past-concerts/' + other.id + '" data-open="' + other.id + '" data-autoplay>hear the ' + esc(other.name) + ' recordings</a></span></p>'
			: '<p class="cd-note"><i class="icon-info" aria-hidden="true"></i><span>No recordings from this concert</span></p>';
		return top + note +
			(rep.length
				? '<ol class="rep ' + songCols(rep.length) + '" aria-label="What we sang">' + rep.map(function (s) {
					return '<li>' + esc(s.title) + (s.by ? '<small>' + esc(s.by) + '</small>' : '') + '</li>';
				}).join('') + '</ol>'
				: '');
	}

	// CSS columns don't expose "last in column", so mark it after layout.
	function markColEnds(card) {
		card.querySelectorAll('.ms-songs, .rep').forEach(function (ol) {
			var li = [].slice.call(ol.children), x = li.map(function (el) { return el.offsetLeft; });
			li.forEach(function (el, i) { el.classList.toggle('col-end', x[i + 1] !== x[i]); });
		});
	}

	function placeCaret(card) {
		var b = ix.querySelector('.ix-c[aria-expanded="true"]');
		if (!b) return;
		var br = b.getBoundingClientRect(), cr = card.getBoundingClientRect();
		card.style.setProperty('--caret', Math.max(24, Math.min(cr.width - 24, br.left + br.width / 2 - cr.left)) + 'px');
	}

	// Open/close motion: the card's height animates (rows below glide) and its
	// margins with it. Each line has its own grid row for a card, so a card
	// closing on one line and another opening on a different line can animate
	// at the same time; switching within a line resizes the one card in place.
	var EASE = 'cubic-bezier(.215,.61,.355,1)';   // easeOutCubic
	function easeOut(p) { return 1 - Math.pow(1 - p, 3); }   // same curve in JS, for the scroll tween
	var T_OPEN = 260, T_CLOSE = 200, T_SWAP = 240;
	function canAnimate(opts) { return !opts.instant && !reduce.matches && typeof Element.prototype.animate === 'function'; }
	function stopAnims(d) { d.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); }); }
	function margins(d) { var cs = getComputedStyle(d); return { marginTop: cs.marginTop, marginBottom: cs.marginBottom }; }
	function collapse(d, dur) {
		d.removeAttribute('id'); d.removeAttribute('aria-labelledby');
		var t = d.querySelector('#cd-title'); if (t) t.removeAttribute('id');
		d.classList.add('closing'); d.setAttribute('aria-hidden', 'true'); d.inert = true;
		var inner = d.querySelector('.cd-in'), h = inner.getBoundingClientRect().height, m = margins(d), o = getComputedStyle(d).opacity;
		stopAnims(d);
		inner.animate([{ height: h + 'px' }, { height: '0px' }], { duration: dur, easing: EASE, fill: 'forwards' });
		d.animate([m, { marginTop: '0px', marginBottom: '0px' }], { duration: dur, easing: EASE, fill: 'forwards' });
		d.animate([{ opacity: o }, { opacity: 0 }], { duration: dur, easing: 'ease-in', fill: 'forwards' })
			.finished.then(function () { d.remove(); }, function () {});
	}
	// from = {h, m, o} when the card was already on screen (switching within a line)
	function grow(d, from) {
		var inner = d.querySelector('.cd-in'), h = inner.getBoundingClientRect().height, m = margins(d);
		var dur = from ? T_SWAP : T_OPEN;
		inner.animate([{ height: (from ? from.h : 0) + 'px' }, { height: h + 'px' }], { duration: dur, easing: EASE });
		d.animate([from ? from.m : { marginTop: '0px', marginBottom: '0px' }, m], { duration: dur, easing: EASE });
		if (!from || +from.o < 1) d.animate([{ opacity: from ? from.o : 0 }, { opacity: 1 }], { duration: dur * .6, easing: 'ease-out' });
		else [].forEach.call(inner.children, function (el) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); });
	}
	// One scroll motion per change. The final scroll position is worked out
	// from the final layout (closing cards hidden, new card full size): the
	// clicked button stays where it was, then nudged up only as far as needed
	// to show the card. Scroll is then tweened on the same curve and duration
	// as the cards, so a card collapsing above and the scroll cancel out
	// exactly and nothing jumps. Browser scroll anchoring is off meanwhile.
	function finalScroll(d, anchor, anchorTop, noScroll) {
		var others = [].filter.call(ix.querySelectorAll('.cd'), function (x) { return x !== d; });
		others.forEach(function (x) { x.style.display = 'none'; });
		var y = scrollY;
		if (anchor && document.contains(anchor)) y += anchor.getBoundingClientRect().top - anchorTop;
		if (!noScroll) {
			var r = d.getBoundingClientRect(), shift = y - scrollY;
			var top = r.top - shift, bottom = r.bottom - shift;
			var mp = document.querySelector('.mp'), limit = (document.documentElement.classList.contains('ms-active') ? mp.getBoundingClientRect().top : innerHeight) - 16;
			// how far up we may scroll: keep the year line (and caret) above the card in view
			var row = anchor && anchor.closest('.ix-row'), head = row ? row.getBoundingClientRect().top - shift - 16 : top - 70;
			if (head < 0) y += head;
			else if (bottom > limit) y += Math.min(bottom - limit, head);
		}
		var max = document.documentElement.scrollHeight - innerHeight;
		others.forEach(function (x) { x.style.display = ''; });
		return Math.max(0, Math.min(max, y));
	}
	var tween = 0;
	function stopTween() { tween++; }
	addEventListener('wheel', stopTween, { passive: true });
	addEventListener('touchstart', stopTween, { passive: true });
	function tweenScroll(target, dur) {
		var id = ++tween, s0 = scrollY, t0 = performance.now(), html = document.documentElement;
		html.style.overflowAnchor = 'none';
		(function f() {
			if (id !== tween) { html.style.overflowAnchor = ''; return; }
			var p = Math.min(1, (performance.now() - t0) / dur), e = easeOut(p);
			window.scrollTo({ top: s0 + (target - s0) * e, behavior: 'instant' });
			if (p < 1) requestAnimationFrame(f);
			else requestAnimationFrame(function () { if (id === tween) window.scrollTo({ top: target, behavior: 'instant' }); html.style.overflowAnchor = ''; });
		})();
	}
	function reveal(d) {
		var r = d.getBoundingClientRect();
		if (r.bottom > innerHeight || r.top < 0) d.scrollIntoView({ block: r.height > innerHeight ? 'start' : 'nearest' });
	}

	function draw(opts) {
		opts = opts || {};
		var anim = canAnimate(opts);
		var hadFocus = !opts.focus && document.activeElement && document.activeElement.closest('.cd:not(.closing)');
		var anchor = opts.anchor, anchorTop = anchor ? anchor.getBoundingClientRect().top : 0;
		ix.querySelectorAll('.ix-c').forEach(function (b) { b.setAttribute('aria-expanded', String(!!cur && b.getAttribute('data-open') === cur.id)); });
		var openIdx = cur ? rows.findIndex(function (r) { return +r.getAttribute('data-year') === cur.year; }) : -1;
		var openLine = layout(openIdx);
		var keep = null;
		[].slice.call(ix.querySelectorAll('.cd')).forEach(function (d) {
			var line = +d.getAttribute('data-line');
			if (!anim) { stopAnims(d); d.remove(); return; }
			if (cur && line === openLine && !keep) { keep = d; return; }
			if (!d.classList.contains('closing')) collapse(d, cur ? T_OPEN : T_CLOSE);
		});
		if (cur) {
			var d = keep, from = null;
			if (d) {
				from = { h: d.querySelector('.cd-in').getBoundingClientRect().height, m: margins(d), o: getComputedStyle(d).opacity };
				stopAnims(d);
				d.classList.remove('closing'); d.removeAttribute('aria-hidden'); d.inert = false;
			} else {
				d = document.createElement('div');
				d.className = 'ms-card cd';
				d.setAttribute('role', 'region');
				d.setAttribute('data-line', openLine);
				d.style.gridRow = String(openLine * 2 + 2);
				rows[Math.min(rows.length - 1, openLine * cols() + cols() - 1)].after(d);   // tab order matches what you see
			}
			d.id = 'cd'; d.setAttribute('aria-labelledby', 'cd-title');
			d.innerHTML = '<div class="cd-in">' + cardHTML(cur) + '</div>';
			d.classList.toggle('swap', anim && !!from);
			markColEnds(d);
			placeCaret(d);
			MS.render();
			// scroll target is worked out from the final layout, before animating
			if (anim) {
				var target = finalScroll(d, anchor, anchorTop, opts.noScroll);
				grow(d, from);
				tweenScroll(target, from ? T_SWAP : T_OPEN);
			} else if (!opts.noScroll) reveal(d);
		}
		// keep whatever was clicked where it was on screen (instant changes)
		if (!anim && anchor && document.contains(anchor)) window.scrollBy(0, anchor.getBoundingClientRect().top - anchorTop);
		if (cur && (opts.focus || hadFocus)) document.getElementById('cd-title').focus({ preventScroll: true });
	}

	function setHash(c) {
		var want = c ? '#past-concerts/' + c.id : '';
		if (location.hash !== want) history.pushState(null, '', want || location.pathname + location.search);
	}
	function open(c, from) {
		opener = from || ix.querySelector('.ix-c[data-open="' + c.id + '"]');
		cur = c; setHash(c);
		draw({ anchor: from, focus: true });
	}
	function close() {
		if (!cur) return;
		var back = opener || ix.querySelector('.ix-c[data-open="' + cur.id + '"]');
		cur = null; setHash(null);
		draw({ anchor: back, noScroll: true });
		if (back) back.focus({ preventScroll: true });
	}

	document.addEventListener('click', function (e) {
		var o = e.target.closest('[data-open]');
		if (o) {
			e.preventDefault();
			var c = MS.byId[o.getAttribute('data-open')];
			if (cur === c) close(); else open(c, o.classList.contains('ix-c') ? o : null);
			if (o.hasAttribute('data-autoplay') && c.hasAudio && MS.state.concert !== c) MS.play(c.id, 0);
			return;
		}
		if (e.target.closest('[data-close]')) close();
	});
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) close(); });

	document.getElementById('mp-open').addEventListener('click', function () {
		if (!MS.state.concert) return;
		if (cur !== MS.state.concert) { cur = MS.state.concert; opener = null; setHash(cur); draw({ noScroll: true, instant: true }); }
		ix.querySelector('.cd').scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
		document.getElementById('cd-title').focus({ preventScroll: true });
	});

	var bar = document.getElementById('mp-bar');
	bar.addEventListener('click', function (e) { var r = this.getBoundingClientRect(); MS.seek((e.clientX - r.left) / r.width); });
	bar.addEventListener('keydown', function (e) {
		var a = MS.audio; if (!MS.state.concert || !isFinite(a.duration)) return;
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { a.currentTime = Math.min(a.duration, a.currentTime + 5); e.preventDefault(); }
		if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { a.currentTime = Math.max(0, a.currentTime - 5); e.preventDefault(); }
		if (e.key === 'Home') { a.currentTime = 0; e.preventDefault(); }
		if (e.key === 'End') { a.currentTime = Math.max(0, a.duration - 1); e.preventDefault(); }
	});
	function barState() {
		var a = MS.audio;
		bar.setAttribute('aria-valuenow', a.duration ? Math.round(a.currentTime / a.duration * 100) : 0);
		bar.setAttribute('aria-valuetext', MS.fmt(a.currentTime) + ' of ' + MS.fmt(a.duration || 0));
	}
	var lastPlayed = null;
	document.addEventListener('ms:state', function () {
		barState();
		var c = MS.state.concert;
		if (c) {
			lastPlayed = c;
			document.getElementById('mp-open').setAttribute('aria-label', 'Now playing ' + c.songs[MS.state.index].title + '. Show ' + c.name);
			return;
		}
		// the player just hid: don't leave focus on one of its controls
		if (!document.activeElement || !document.activeElement.closest('.mp')) return;
		var t = (cur && document.getElementById('cd-title')) || (lastPlayed && ix.querySelector('.ix-c[data-open="' + lastPlayed.id + '"]'));
		if (t) t.focus({ preventScroll: true });
	});
	MS.audio.addEventListener('timeupdate', barState);

	function fromURL() {
		var m = location.hash.match(/^#past-concerts\/(.+)$/), id = m ? decodeURIComponent(m[1]) : null;
		cur = (id && MS.byId[id]) || null; opener = null;
		draw({ instant: true, noScroll: !m });
	}
	addEventListener('popstate', fromURL);
	narrow.addEventListener('change', function () { draw({ noScroll: true, instant: true }); });
	var t; addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { var d = ix.querySelector('.cd:not(.closing)'); if (d) { markColEnds(d); placeCaret(d); } }, 100); });
	fromURL();
});

