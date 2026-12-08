(function e(t,n,r){function s(o,u){if(!n[o]){if(!t[o]){var a=typeof require=="function"&&require;if(!u&&a)return a(o,!0);if(i)return i(o,!0);var f=new Error("Cannot find module '"+o+"'");throw f.code="MODULE_NOT_FOUND",f}var l=n[o]={exports:{}};t[o][0].call(l.exports,function(e){var n=t[o][1][e];return s(n?n:e)},l,l.exports,e,t,n,r)}return n[o].exports}var i=typeof require=="function"&&require;for(var o=0;o<r.length;o++)s(r[o]);return s})({1:[function(require,module,exports){
'use strict';

var PlayerUI = require('./modules/PlayerUI');
var MusicPlayer;

var main = {
	
	init: function(){
		this.alumni_section();
		this.load_playlists();
		
		this.init_analytics();
		this.init_stripe();
	},
	
	
	
	ajax: function(options){
		var ajx, response, params='';
	
		if(options.data!==undefined){
			var ct=0;
			for(var idx in options.data){
				ct++;
				var cha = (ct==1) ? '?': '&';
				params+= cha+idx+'='+options.data[idx];
			}
		}
		
		if(window.XMLHttpRequest){
			ajx = new XMLHttpRequest();
		}else{
			ajx = new ActiveXObject("Microsoft.XMLHTTP");
		}
		ajx.onreadystatechange = function() {
			if(ajx.readyState==4 && ajx.status==200){
				options.done(ajx.responseText);
			}
		}
		
		ajx.open(options.type, options.url+params, true);
		ajx.send();
	},
	
	
	
	alumni_section: function() {
		var alumni_frame = document.querySelector('.alumni');
		var alumni_btn = alumni_frame.querySelector('[data-action=alumni-toggle]');
		
		alumni_btn.addEventListener('click', function(){
			alumni_frame.classList.toggle('expand');
		});
	},



	analyticsEvent: function(options){
		options.hitType = 'event';
		
		if(window.ga) { 
			ga('send', options);
		}
	},



	donationAnalytics: function(action, amount){
		this.analyticsEvent({
			eventCategory: 'Donation',
			eventAction: action,
			eventValue: amount
		});
	},



	for_each: function(list, callback) {
		for(var x=0, l=list.length; x<l; x++){
			callback(list[x], x);
		}
	},



	init_analytics: function(){
		(function(i,s,o,g,r,a,m){i['GoogleAnalyticsObject']=r;i[r]=i[r]||function(){
		(i[r].q=i[r].q||[]).push(arguments)},i[r].l=1*new Date();a=s.createElement(o),
		m=s.getElementsByTagName(o)[0];a.async=1;a.src=g;m.parentNode.insertBefore(a,m)
		})(window,document,'script','https://www.google-analytics.com/analytics.js','ga');
		
		ga('create', 'UA-82097543-1', 'auto');
		ga('send', 'pageview');
	},



	init_stripe: function(){
		var donate_btn = document.getElementById('donate_button');
		var donation_amt = document.getElementById('donation_amount');
		var thank_you = document.getElementById('contribution_thank_you');
		var thank_you_close = document.getElementById('close_thank_you_button');
		
		if(window.StripeCheckout) {
			var handler = StripeCheckout.configure({
				key: 'pk_live_hYroZcHHNXiRs1XMq1dITtaA',
				image: 'https://mayfieldsingers.org/apple-touch-icon.png',
				locale: 'auto',
				token: function(token) {
					
					var amt = donation_amt.value;
					
					main.ajax({
						url: './scripts/stripe.php',
						type: 'GET',
						data: {
							amount: amt * 100,
							token: token.id,
							email: token.email
						},
						done: function(response){
							if(response==='success'){							
								document.querySelector('[data-amount]').innerHTML = amt;
								thank_you.classList.add('visible');
								main.donationAnalytics('paid', donation_amt.value);
							}
							else {
								thank_you.classList.add('visible', 'error');
							}
						}
					});
				}
			});
		
			donate_btn.addEventListener('click', function(e) {
				// Open Checkout with further options:
				handler.open({
					name: 'Mayfield Singers Donation',
					description: 'Charitable Contribution',
					amount: donation_amt.value * 100
				});
				main.donationAnalytics('triggered', donation_amt.value);
				e.preventDefault();
			});
			
			thank_you_close.addEventListener('click', function(e) { thank_you.classList.remove('visible', 'error'); })
				
			//Close Checkout on page navigation:
			window.addEventListener('popstate', function() {
				handler.close();
			});
		}
	},



	load_playlists: function() {
		// the home page's Past Concerts section (scripts/past-concerts.js) replaced this player
		if(!document.getElementById('audio_player')) return;
		this.ajax({
			url: '/audio/library.json',
			type: 'GET',
			done: function(data){			
				var el = document.getElementById('audio_player');
				
				MusicPlayer = new PlayerUI(el, {show_all: false, download: false}, JSON.parse(data));
				MusicPlayer.populateLists();
			}
		});
	}
};

main.init();
},{"./modules/PlayerUI":2}],2:[function(require,module,exports){
'use strict';


var Song = require('./Song');

function PlayerUI(parent_el, options, data) {
	this.el = parent_el;
	this.options = {
		show_all: options.show_all || false,
		download: options.download || false
	};
	
	this.list_ul = this.el.querySelector('[data-playlist-container]');
	this.songs_div = this.el.querySelector('[data-song-container]');
	
	this.picture_frame = document.getElementById('picture_frame');
	this.picture_frame_img = this.picture_frame.querySelector('img');
	
	this.close_picture_frame = this.picture_frame.querySelector('[data-close-modal="picture_frame"]');
	this.close_picture_frame.addEventListener('click', function(e){
		this.picture_frame.classList.remove('visible');
	}.bind(this));
	
	this.audio_folder = data.audio_folder;
	this.playlists = data.playlists;

	this.cur_list = 0;
	this.cur_song = [];
}

var proto = PlayerUI.prototype;



// ••••••••••
// PUBLIC METHODS
// ••••••••••

proto.populateLists = function() {
	this.list_ul.innerHTML = '';
	
	for(var x=0, l=this.playlists.length; x<l; x++) {
		var list = this.playlists[x];
		var li = this._getListLi(list, x);
		this.list_ul.appendChild(li);
		
		this.populateSongs(x);
	}
};



proto.populateSongs = function(list_idx) {
	var div = document.createElement('div');
	div.classList.add('playlist');
	div.setAttribute('data-playlist', list_idx);
	
	if(this.cur_list===list_idx) {
		div.classList.add('selected');
	}
	
	var ul = document.createElement('ul');
	div.appendChild(ul);
	
	var playlist = this.playlists[list_idx];
	var song_list = playlist.songs;
	
	for(var x=0, l=song_list.length; x<l; x++) {
		var song = song_list[x];
		
		if(this.options.show_all || song.make_public){
			var li = this._getSongLi(song, x);
			ul.appendChild(li);
		}
	}
	
	var listExtras = this._getListExtras(playlist);
	if (listExtras) { div.appendChild(listExtras); }
	
	this.songs_div.appendChild(div);
};


// ••••••••••
// PRIVATE METHODS
// ••••••••••

proto._advancePlaylist = function(){
	if (this.cur_song[1] < this.playlists[this.cur_song[0]].songs.length-1) {
		this.cur_song[1]++;
		
		var song = this.playlists[this.cur_song[0]].songs[this.cur_song[1]];
		
		if(this.options.show_all || song.make_public) {
			return true;
		} else {
			return this._advancePlaylist();
		}
		
	} else {
		return false;
	}
};



proto._clearClasses = function(selector, classArray) {
	var els = document.querySelectorAll(selector);
	for(var x=0, l=els.length; x<l; x++){
		for(var i=0, len=classArray.length; i<len; i++) {
			els[x].classList.remove(classArray[i]);
		}
	}
};



proto.getDownloadLink = function(folder, zipfile) {
	var a = document.createElement('a');
	a.setAttribute('href', '/audio/'+folder+'/'+zipfile);
	a.setAttribute('class', 'icon-download');
	a.setAttribute('download', zipfile);
	
	var label = document.createTextNode('Download');
	a.appendChild(label);
	
	return a;
};



proto.getProgramLink = function(link) {
	var a = document.createElement('a');
	a.setAttribute('href', '/programs/'+link);
	a.setAttribute('class', 'icon-document-blank');
	
	var label = document.createTextNode('Program');
	a.appendChild(label);
	
	return a;
};



proto.getPhotoLink = function(photo) {
	var a = document.createElement('a');
	a.setAttribute('href', '#');
	a.setAttribute('class', 'icon-picture');
	a.setAttribute('data-show-photo', '/portraits/'+photo);
	
	a.addEventListener('click', function(e){
		e.preventDefault();
		
		this.picture_frame_img.src = '/imgs/portraits/'+ photo;
		this.picture_frame.classList.add('visible');
	}.bind(this));
	
	var label = document.createTextNode('Photo');
	a.appendChild(label);
	
	return a;
};

proto.getVideoLink = function(video) {
	var a = document.createElement('a');
	a.setAttribute('href', video);
	a.setAttribute('class', 'icon-video');
	
	var label = document.createTextNode('Video');
	a.appendChild(label);
	
	return a;
};



proto._getListExtras = function(list) {
	
	var tests = {
		program: !!list.program,
		photo: !!list.photo,
		video: !!list.video,
		invitation: !!list.invitation,
		download: this.options.download && !!list.download
	};
	
	if (this._testConditions(tests)) {
	
		var div = document.createElement('div');
		div.setAttribute('class', 'playlist_extras');
		
		if(tests.program){ div.appendChild( this.getProgramLink(list.program) ); }
		
		if(tests.photo){ div.appendChild( this.getPhotoLink(list.photo) ); }
		
		if(tests.video){ div.appendChild( this.getVideoLink(list.video) ); }
		
		if(tests.download){ div.appendChild( this.getDownloadLink(list.folder, list.download) ); }
		
		return div;
		
	} else {
		return null;
	}
};



proto._getListLi = function(list, idx) {
	var li = document.createElement('li');
	li.setAttribute('data-playlist-trigger', idx);
	
	if(idx==this.cur_list){
		li.classList.add('selected');
	}
	
	var span = document.createElement('span');
	var txt = document.createTextNode(list.playlist_name);
	span.appendChild(txt);
	li.appendChild(span);
	
	var parent = this;
	
	li.addEventListener('click', function(e) {
		parent._listBtnClick(this, parent);
	});
	
	return li;
};



proto._getSongLi = function(song, idx) {
	var li = document.createElement('li');
	li.setAttribute('data-song', idx);
	
	var span = document.createElement('span');
	var txt = document.createTextNode(song.title);
	var div = document.createElement('div');
	div.classList.add('progress_bar');
	span.appendChild(txt);
	li.appendChild(span);
	li.appendChild(div);
	
	var parent = this;
	
	li.addEventListener('click', function(e){
		parent._songBtnClick(this, parent);
	});
	
	return li;
};



proto._listBtnClick = function(btn, parent) {
	parent._clearClasses('[data-playlist-trigger]', ['selected']);
	parent._clearClasses('.playlist', ['selected']);
	
	parent.cur_list = btn.getAttribute('data-playlist-trigger');

	btn.classList.add('selected');
	document.querySelector('.playlist[data-playlist="'+ parent.cur_list +'"]').classList.add('selected');
};



proto._songAnalytics = function(song_coord, action){
	if(window.ga) {
		ga('send', {
			hitType: 'event',
			eventCategory: 'Music Player',
			eventAction: action,
			eventLabel: this.playlists[song_coord[0]].songs[song_coord[1]].title,
			eventValue: song_coord[0]
		});
	}
};



proto._songBtnClick = function(btn, parent) {
	var idx = btn.getAttribute('data-song');
	var progress_bar = btn.querySelector('.progress_bar');
	var playlist = parent.playlists[parent.cur_list];
	var song = playlist.songs[idx];
	
	if(song.audio === undefined){
		var path = this.audio_folder +'/'+ playlist.folder +'/'+ song.filename;
		song.audio = new Song(path);
	}
	
	if(btn.classList.contains('paused')){ // unpause song
		
		song.audio.play();
		btn.classList.remove('paused');
		this._updatePlayhead(progress_bar, song.audio);
		
	} else {
		if(btn.classList.contains('playing')){ // pause song
			
			song.audio.pause();
			btn.classList.add('paused');
			cancelAnimationFrame(this.animator);
			
		} else { // play new song
			
			if(parent.cur_song.length>1){
				parent.playlists[this.cur_song[0]].songs[this.cur_song[1]].audio.stop();
				cancelAnimationFrame(this.animator);
			}
			
			parent._clearClasses('[data-song]', ['playing', 'paused']);
			
			parent.cur_song = [parent.cur_list, idx];
			
			song.audio.play();
			
			this._songAnalytics(parent.cur_song, 'play');
			
			btn.classList.add('playing');
			this._updatePlayhead(progress_bar, song.audio);
		}
	}
}



proto._songEnded = function() {
	this._songAnalytics(this.cur_song, 'complete');
	
	this._clearClasses('[data-song]', ['playing', 'paused']);
	
	if (this._advancePlaylist()) {
		this._songBtnClick(this.songs_div.querySelector('[data-playlist="'+ this.cur_song[0] +'"] [data-song="'+ this.cur_song[1] +'"]'), this);
	}
};



proto._testConditions = function(list) {
	var test = false;
	
	while (test==false) {
		for (var cond in list) {
			if (list[cond]) {
				test = true;
			}
		}
		break;
	}
	
	return test;
};



proto._updatePlayhead = function(el, song) {
	if(song.ended()) {
		cancelAnimationFrame(this.animator);
		this._songEnded();
	} else {
		el.style.width = song.getPercentPlayed() + '%';
		
		this.animator = requestAnimationFrame(function(){
			this._updatePlayhead(el, song);
		}.bind(this));
	
	}
};



module.exports = PlayerUI;





},{"./Song":3}],3:[function(require,module,exports){
'use strict';

function Song(url) {
	this.song = new Audio(url);
}

var proto = Song.prototype;



// ••••••••••
// PUBLIC METHODS
// ••••••••••

proto.ended = function(){
	return this.song.ended;
};



proto.getPercentPlayed = function() {
	return this.song.currentTime / this.song.duration * 100;
};



proto.pause = function() {
	this.song.pause();
};



proto.play = function() {
	this.song.play();
};



proto.stop = function() {
	this.song.pause();
	this.song.currentTime = 0;
};



module.exports = Song;	
},{}]},{},[1])
//# sourceMappingURL=data:application/json;charset:utf-8;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbIm5vZGVfbW9kdWxlcy9icm93c2VyLXBhY2svX3ByZWx1ZGUuanMiLCJzcmMvanMvbWFpbi5qcyIsInNyYy9qcy9tb2R1bGVzL1BsYXllclVJLmpzIiwic3JjL2pzL21vZHVsZXMvU29uZy5qcyJdLCJuYW1lcyI6W10sIm1hcHBpbmdzIjoiQUFBQTtBQ0FBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTs7QUMxS0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7O0FDMVhBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBIiwiZmlsZSI6ImdlbmVyYXRlZC5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzQ29udGVudCI6WyIoZnVuY3Rpb24gZSh0LG4scil7ZnVuY3Rpb24gcyhvLHUpe2lmKCFuW29dKXtpZighdFtvXSl7dmFyIGE9dHlwZW9mIHJlcXVpcmU9PVwiZnVuY3Rpb25cIiYmcmVxdWlyZTtpZighdSYmYSlyZXR1cm4gYShvLCEwKTtpZihpKXJldHVybiBpKG8sITApO3ZhciBmPW5ldyBFcnJvcihcIkNhbm5vdCBmaW5kIG1vZHVsZSAnXCIrbytcIidcIik7dGhyb3cgZi5jb2RlPVwiTU9EVUxFX05PVF9GT1VORFwiLGZ9dmFyIGw9bltvXT17ZXhwb3J0czp7fX07dFtvXVswXS5jYWxsKGwuZXhwb3J0cyxmdW5jdGlvbihlKXt2YXIgbj10W29dWzFdW2VdO3JldHVybiBzKG4/bjplKX0sbCxsLmV4cG9ydHMsZSx0LG4scil9cmV0dXJuIG5bb10uZXhwb3J0c312YXIgaT10eXBlb2YgcmVxdWlyZT09XCJmdW5jdGlvblwiJiZyZXF1aXJlO2Zvcih2YXIgbz0wO288ci5sZW5ndGg7bysrKXMocltvXSk7cmV0dXJuIHN9KSIsIid1c2Ugc3RyaWN0JztcblxudmFyIFBsYXllclVJID0gcmVxdWlyZSgnLi9tb2R1bGVzL1BsYXllclVJJyk7XG52YXIgTXVzaWNQbGF5ZXI7XG5cbnZhciBtYWluID0ge1xuXHRcblx0aW5pdDogZnVuY3Rpb24oKXtcblx0XHR0aGlzLmFsdW1uaV9zZWN0aW9uKCk7XG5cdFx0dGhpcy5sb2FkX3BsYXlsaXN0cygpO1xuXHRcdFxuXHRcdHRoaXMuaW5pdF9hbmFseXRpY3MoKTtcblx0XHR0aGlzLmluaXRfc3RyaXBlKCk7XG5cdH0sXG5cdFxuXHRcblx0XG5cdGFqYXg6IGZ1bmN0aW9uKG9wdGlvbnMpe1xuXHRcdHZhciBhangsIHJlc3BvbnNlLCBwYXJhbXM9Jyc7XG5cdFxuXHRcdGlmKG9wdGlvbnMuZGF0YSE9PXVuZGVmaW5lZCl7XG5cdFx0XHR2YXIgY3Q9MDtcblx0XHRcdGZvcih2YXIgaWR4IGluIG9wdGlvbnMuZGF0YSl7XG5cdFx0XHRcdGN0Kys7XG5cdFx0XHRcdHZhciBjaGEgPSAoY3Q9PTEpID8gJz8nOiAnJic7XG5cdFx0XHRcdHBhcmFtcys9IGNoYStpZHgrJz0nK29wdGlvbnMuZGF0YVtpZHhdO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRcblx0XHRpZih3aW5kb3cuWE1MSHR0cFJlcXVlc3Qpe1xuXHRcdFx0YWp4ID0gbmV3IFhNTEh0dHBSZXF1ZXN0KCk7XG5cdFx0fWVsc2V7XG5cdFx0XHRhanggPSBuZXcgQWN0aXZlWE9iamVjdChcIk1pY3Jvc29mdC5YTUxIVFRQXCIpO1xuXHRcdH1cblx0XHRhangub25yZWFkeXN0YXRlY2hhbmdlID0gZnVuY3Rpb24oKSB7XG5cdFx0XHRpZihhangucmVhZHlTdGF0ZT09NCAmJiBhanguc3RhdHVzPT0yMDApe1xuXHRcdFx0XHRvcHRpb25zLmRvbmUoYWp4LnJlc3BvbnNlVGV4dCk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdFxuXHRcdGFqeC5vcGVuKG9wdGlvbnMudHlwZSwgb3B0aW9ucy51cmwrcGFyYW1zLCB0cnVlKTtcblx0XHRhanguc2VuZCgpO1xuXHR9LFxuXHRcblx0XG5cdFxuXHRhbHVtbmlfc2VjdGlvbjogZnVuY3Rpb24oKSB7XG5cdFx0dmFyIGFsdW1uaV9mcmFtZSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5hbHVtbmknKTtcblx0XHR2YXIgYWx1bW5pX2J0biA9IGFsdW1uaV9mcmFtZS5xdWVyeVNlbGVjdG9yKCdbZGF0YS1hY3Rpb249YWx1bW5pLXRvZ2dsZV0nKTtcblx0XHRcblx0XHRhbHVtbmlfYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24oKXtcblx0XHRcdGFsdW1uaV9mcmFtZS5jbGFzc0xpc3QudG9nZ2xlKCdleHBhbmQnKTtcblx0XHR9KTtcblx0fSxcblxuXG5cblx0YW5hbHl0aWNzRXZlbnQ6IGZ1bmN0aW9uKG9wdGlvbnMpe1xuXHRcdG9wdGlvbnMuaGl0VHlwZSA9ICdldmVudCc7XG5cdFx0XG5cdFx0aWYod2luZG93LmdhKSB7IFxuXHRcdFx0Z2EoJ3NlbmQnLCBvcHRpb25zKTtcblx0XHR9XG5cdH0sXG5cblxuXG5cdGRvbmF0aW9uQW5hbHl0aWNzOiBmdW5jdGlvbihhY3Rpb24sIGFtb3VudCl7XG5cdFx0dGhpcy5hbmFseXRpY3NFdmVudCh7XG5cdFx0XHRldmVudENhdGVnb3J5OiAnRG9uYXRpb24nLFxuXHRcdFx0ZXZlbnRBY3Rpb246IGFjdGlvbixcblx0XHRcdGV2ZW50VmFsdWU6IGFtb3VudFxuXHRcdH0pO1xuXHR9LFxuXG5cblxuXHRmb3JfZWFjaDogZnVuY3Rpb24obGlzdCwgY2FsbGJhY2spIHtcblx0XHRmb3IodmFyIHg9MCwgbD1saXN0Lmxlbmd0aDsgeDxsOyB4Kyspe1xuXHRcdFx0Y2FsbGJhY2sobGlzdFt4XSwgeCk7XG5cdFx0fVxuXHR9LFxuXG5cblxuXHRpbml0X2FuYWx5dGljczogZnVuY3Rpb24oKXtcblx0XHQoZnVuY3Rpb24oaSxzLG8sZyxyLGEsbSl7aVsnR29vZ2xlQW5hbHl0aWNzT2JqZWN0J109cjtpW3JdPWlbcl18fGZ1bmN0aW9uKCl7XG5cdFx0KGlbcl0ucT1pW3JdLnF8fFtdKS5wdXNoKGFyZ3VtZW50cyl9LGlbcl0ubD0xKm5ldyBEYXRlKCk7YT1zLmNyZWF0ZUVsZW1lbnQobyksXG5cdFx0bT1zLmdldEVsZW1lbnRzQnlUYWdOYW1lKG8pWzBdO2EuYXN5bmM9MTthLnNyYz1nO20ucGFyZW50Tm9kZS5pbnNlcnRCZWZvcmUoYSxtKVxuXHRcdH0pKHdpbmRvdyxkb2N1bWVudCwnc2NyaXB0JywnaHR0cHM6Ly93d3cuZ29vZ2xlLWFuYWx5dGljcy5jb20vYW5hbHl0aWNzLmpzJywnZ2EnKTtcblx0XHRcblx0XHRnYSgnY3JlYXRlJywgJ1VBLTgyMDk3NTQzLTEnLCAnYXV0bycpO1xuXHRcdGdhKCdzZW5kJywgJ3BhZ2V2aWV3Jyk7XG5cdH0sXG5cblxuXG5cdGluaXRfc3RyaXBlOiBmdW5jdGlvbigpe1xuXHRcdHZhciBkb25hdGVfYnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RvbmF0ZV9idXR0b24nKTtcblx0XHR2YXIgZG9uYXRpb25fYW10ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RvbmF0aW9uX2Ftb3VudCcpO1xuXHRcdHZhciB0aGFua195b3UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udHJpYnV0aW9uX3RoYW5rX3lvdScpO1xuXHRcdHZhciB0aGFua195b3VfY2xvc2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xvc2VfdGhhbmtfeW91X2J1dHRvbicpO1xuXHRcdFxuXHRcdGlmKHdpbmRvdy5TdHJpcGVDaGVja291dCkge1xuXHRcdFx0dmFyIGhhbmRsZXIgPSBTdHJpcGVDaGVja291dC5jb25maWd1cmUoe1xuXHRcdFx0XHRrZXk6ICdwa19saXZlX2hZcm9aY0hITlhpUnMxWE1xMWRJVHRhQScsXG5cdFx0XHRcdGltYWdlOiAnaHR0cHM6Ly9tYXlmaWVsZHNpbmdlcnMub3JnL2FwcGxlLXRvdWNoLWljb24ucG5nJyxcblx0XHRcdFx0bG9jYWxlOiAnYXV0bycsXG5cdFx0XHRcdHRva2VuOiBmdW5jdGlvbih0b2tlbikge1xuXHRcdFx0XHRcdFxuXHRcdFx0XHRcdHZhciBhbXQgPSBkb25hdGlvbl9hbXQudmFsdWU7XG5cdFx0XHRcdFx0XG5cdFx0XHRcdFx0bWFpbi5hamF4KHtcblx0XHRcdFx0XHRcdHVybDogJy4vc2NyaXB0cy9zdHJpcGUucGhwJyxcblx0XHRcdFx0XHRcdHR5cGU6ICdHRVQnLFxuXHRcdFx0XHRcdFx0ZGF0YToge1xuXHRcdFx0XHRcdFx0XHRhbW91bnQ6IGFtdCAqIDEwMCxcblx0XHRcdFx0XHRcdFx0dG9rZW46IHRva2VuLmlkLFxuXHRcdFx0XHRcdFx0XHRlbWFpbDogdG9rZW4uZW1haWxcblx0XHRcdFx0XHRcdH0sXG5cdFx0XHRcdFx0XHRkb25lOiBmdW5jdGlvbihyZXNwb25zZSl7XG5cdFx0XHRcdFx0XHRcdGlmKHJlc3BvbnNlPT09J3N1Y2Nlc3MnKXtcdFx0XHRcdFx0XHRcdFxuXHRcdFx0XHRcdFx0XHRcdGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWFtb3VudF0nKS5pbm5lckhUTUwgPSBhbXQ7XG5cdFx0XHRcdFx0XHRcdFx0dGhhbmtfeW91LmNsYXNzTGlzdC5hZGQoJ3Zpc2libGUnKTtcblx0XHRcdFx0XHRcdFx0XHRtYWluLmRvbmF0aW9uQW5hbHl0aWNzKCdwYWlkJywgZG9uYXRpb25fYW10LnZhbHVlKTtcblx0XHRcdFx0XHRcdFx0fVxuXHRcdFx0XHRcdFx0XHRlbHNlIHtcblx0XHRcdFx0XHRcdFx0XHR0aGFua195b3UuY2xhc3NMaXN0LmFkZCgndmlzaWJsZScsICdlcnJvcicpO1xuXHRcdFx0XHRcdFx0XHR9XG5cdFx0XHRcdFx0XHR9XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdH1cblx0XHRcdH0pO1xuXHRcdFxuXHRcdFx0ZG9uYXRlX2J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGZ1bmN0aW9uKGUpIHtcblx0XHRcdFx0Ly8gT3BlbiBDaGVja291dCB3aXRoIGZ1cnRoZXIgb3B0aW9uczpcblx0XHRcdFx0aGFuZGxlci5vcGVuKHtcblx0XHRcdFx0XHRuYW1lOiAnTWF5ZmllbGQgU2luZ2VycyBEb25hdGlvbicsXG5cdFx0XHRcdFx0ZGVzY3JpcHRpb246ICdDaGFyaXRhYmxlIENvbnRyaWJ1dGlvbicsXG5cdFx0XHRcdFx0YW1vdW50OiBkb25hdGlvbl9hbXQudmFsdWUgKiAxMDBcblx0XHRcdFx0fSk7XG5cdFx0XHRcdG1haW4uZG9uYXRpb25BbmFseXRpY3MoJ3RyaWdnZXJlZCcsIGRvbmF0aW9uX2FtdC52YWx1ZSk7XG5cdFx0XHRcdGUucHJldmVudERlZmF1bHQoKTtcblx0XHRcdH0pO1xuXHRcdFx0XG5cdFx0XHR0aGFua195b3VfY2xvc2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKSB7IHRoYW5rX3lvdS5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJywgJ2Vycm9yJyk7IH0pXG5cdFx0XHRcdFxuXHRcdFx0Ly9DbG9zZSBDaGVja291dCBvbiBwYWdlIG5hdmlnYXRpb246XG5cdFx0XHR3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9wc3RhdGUnLCBmdW5jdGlvbigpIHtcblx0XHRcdFx0aGFuZGxlci5jbG9zZSgpO1xuXHRcdFx0fSk7XG5cdFx0fVxuXHR9LFxuXG5cblxuXHRsb2FkX3BsYXlsaXN0czogZnVuY3Rpb24oKSB7XG5cdFx0dGhpcy5hamF4KHtcblx0XHRcdHVybDogJy9hdWRpby9saWJyYXJ5Lmpzb24nLFxuXHRcdFx0dHlwZTogJ0dFVCcsXG5cdFx0XHRkb25lOiBmdW5jdGlvbihkYXRhKXtcdFx0XHRcblx0XHRcdFx0dmFyIGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2F1ZGlvX3BsYXllcicpO1xuXHRcdFx0XHRcblx0XHRcdFx0TXVzaWNQbGF5ZXIgPSBuZXcgUGxheWVyVUkoZWwsIHtzaG93X2FsbDogZmFsc2UsIGRvd25sb2FkOiBmYWxzZX0sIEpTT04ucGFyc2UoZGF0YSkpO1xuXHRcdFx0XHRNdXNpY1BsYXllci5wb3B1bGF0ZUxpc3RzKCk7XG5cdFx0XHR9XG5cdFx0fSk7XG5cdH1cbn07XG5cbm1haW4uaW5pdCgpOyIsIid1c2Ugc3RyaWN0JztcblxuXG52YXIgU29uZyA9IHJlcXVpcmUoJy4vU29uZycpO1xuXG5mdW5jdGlvbiBQbGF5ZXJVSShwYXJlbnRfZWwsIG9wdGlvbnMsIGRhdGEpIHtcblx0dGhpcy5lbCA9IHBhcmVudF9lbDtcblx0dGhpcy5vcHRpb25zID0ge1xuXHRcdHNob3dfYWxsOiBvcHRpb25zLnNob3dfYWxsIHx8IGZhbHNlLFxuXHRcdGRvd25sb2FkOiBvcHRpb25zLmRvd25sb2FkIHx8IGZhbHNlXG5cdH07XG5cdFxuXHR0aGlzLmxpc3RfdWwgPSB0aGlzLmVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXBsYXlsaXN0LWNvbnRhaW5lcl0nKTtcblx0dGhpcy5zb25nc19kaXYgPSB0aGlzLmVsLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXNvbmctY29udGFpbmVyXScpO1xuXHRcblx0dGhpcy5waWN0dXJlX2ZyYW1lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BpY3R1cmVfZnJhbWUnKTtcblx0dGhpcy5waWN0dXJlX2ZyYW1lX2ltZyA9IHRoaXMucGljdHVyZV9mcmFtZS5xdWVyeVNlbGVjdG9yKCdpbWcnKTtcblx0XG5cdHRoaXMuY2xvc2VfcGljdHVyZV9mcmFtZSA9IHRoaXMucGljdHVyZV9mcmFtZS5xdWVyeVNlbGVjdG9yKCdbZGF0YS1jbG9zZS1tb2RhbD1cInBpY3R1cmVfZnJhbWVcIl0nKTtcblx0dGhpcy5jbG9zZV9waWN0dXJlX2ZyYW1lLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24oZSl7XG5cdFx0dGhpcy5waWN0dXJlX2ZyYW1lLmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcblx0fS5iaW5kKHRoaXMpKTtcblx0XG5cdHRoaXMuYXVkaW9fZm9sZGVyID0gZGF0YS5hdWRpb19mb2xkZXI7XG5cdHRoaXMucGxheWxpc3RzID0gZGF0YS5wbGF5bGlzdHM7XG5cblx0dGhpcy5jdXJfbGlzdCA9IDA7XG5cdHRoaXMuY3VyX3NvbmcgPSBbXTtcbn1cblxudmFyIHByb3RvID0gUGxheWVyVUkucHJvdG90eXBlO1xuXG5cblxuLy8g4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCiXG4vLyBQVUJMSUMgTUVUSE9EU1xuLy8g4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCiXG5cbnByb3RvLnBvcHVsYXRlTGlzdHMgPSBmdW5jdGlvbigpIHtcblx0dGhpcy5saXN0X3VsLmlubmVySFRNTCA9ICcnO1xuXHRcblx0Zm9yKHZhciB4PTAsIGw9dGhpcy5wbGF5bGlzdHMubGVuZ3RoOyB4PGw7IHgrKykge1xuXHRcdHZhciBsaXN0ID0gdGhpcy5wbGF5bGlzdHNbeF07XG5cdFx0dmFyIGxpID0gdGhpcy5fZ2V0TGlzdExpKGxpc3QsIHgpO1xuXHRcdHRoaXMubGlzdF91bC5hcHBlbmRDaGlsZChsaSk7XG5cdFx0XG5cdFx0dGhpcy5wb3B1bGF0ZVNvbmdzKHgpO1xuXHR9XG59O1xuXG5cblxucHJvdG8ucG9wdWxhdGVTb25ncyA9IGZ1bmN0aW9uKGxpc3RfaWR4KSB7XG5cdHZhciBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcblx0ZGl2LmNsYXNzTGlzdC5hZGQoJ3BsYXlsaXN0Jyk7XG5cdGRpdi5zZXRBdHRyaWJ1dGUoJ2RhdGEtcGxheWxpc3QnLCBsaXN0X2lkeCk7XG5cdFxuXHRpZih0aGlzLmN1cl9saXN0PT09bGlzdF9pZHgpIHtcblx0XHRkaXYuY2xhc3NMaXN0LmFkZCgnc2VsZWN0ZWQnKTtcblx0fVxuXHRcblx0dmFyIHVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndWwnKTtcblx0ZGl2LmFwcGVuZENoaWxkKHVsKTtcblx0XG5cdHZhciBwbGF5bGlzdCA9IHRoaXMucGxheWxpc3RzW2xpc3RfaWR4XTtcblx0dmFyIHNvbmdfbGlzdCA9IHBsYXlsaXN0LnNvbmdzO1xuXHRcblx0Zm9yKHZhciB4PTAsIGw9c29uZ19saXN0Lmxlbmd0aDsgeDxsOyB4KyspIHtcblx0XHR2YXIgc29uZyA9IHNvbmdfbGlzdFt4XTtcblx0XHRcblx0XHRpZih0aGlzLm9wdGlvbnMuc2hvd19hbGwgfHwgc29uZy5tYWtlX3B1YmxpYyl7XG5cdFx0XHR2YXIgbGkgPSB0aGlzLl9nZXRTb25nTGkoc29uZywgeCk7XG5cdFx0XHR1bC5hcHBlbmRDaGlsZChsaSk7XG5cdFx0fVxuXHR9XG5cdFxuXHR2YXIgbGlzdEV4dHJhcyA9IHRoaXMuX2dldExpc3RFeHRyYXMocGxheWxpc3QpO1xuXHRpZiAobGlzdEV4dHJhcykgeyBkaXYuYXBwZW5kQ2hpbGQobGlzdEV4dHJhcyk7IH1cblx0XG5cdHRoaXMuc29uZ3NfZGl2LmFwcGVuZENoaWxkKGRpdik7XG59O1xuXG5cbi8vIOKAouKAouKAouKAouKAouKAouKAouKAouKAouKAolxuLy8gUFJJVkFURSBNRVRIT0RTXG4vLyDigKLigKLigKLigKLigKLigKLigKLigKLigKLigKJcblxucHJvdG8uX2FkdmFuY2VQbGF5bGlzdCA9IGZ1bmN0aW9uKCl7XG5cdGlmICh0aGlzLmN1cl9zb25nWzFdIDwgdGhpcy5wbGF5bGlzdHNbdGhpcy5jdXJfc29uZ1swXV0uc29uZ3MubGVuZ3RoLTEpIHtcblx0XHR0aGlzLmN1cl9zb25nWzFdKys7XG5cdFx0XG5cdFx0dmFyIHNvbmcgPSB0aGlzLnBsYXlsaXN0c1t0aGlzLmN1cl9zb25nWzBdXS5zb25nc1t0aGlzLmN1cl9zb25nWzFdXTtcblx0XHRcblx0XHRpZih0aGlzLm9wdGlvbnMuc2hvd19hbGwgfHwgc29uZy5tYWtlX3B1YmxpYykge1xuXHRcdFx0cmV0dXJuIHRydWU7XG5cdFx0fSBlbHNlIHtcblx0XHRcdHJldHVybiB0aGlzLl9hZHZhbmNlUGxheWxpc3QoKTtcblx0XHR9XG5cdFx0XG5cdH0gZWxzZSB7XG5cdFx0cmV0dXJuIGZhbHNlO1xuXHR9XG59O1xuXG5cblxucHJvdG8uX2NsZWFyQ2xhc3NlcyA9IGZ1bmN0aW9uKHNlbGVjdG9yLCBjbGFzc0FycmF5KSB7XG5cdHZhciBlbHMgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKHNlbGVjdG9yKTtcblx0Zm9yKHZhciB4PTAsIGw9ZWxzLmxlbmd0aDsgeDxsOyB4Kyspe1xuXHRcdGZvcih2YXIgaT0wLCBsZW49Y2xhc3NBcnJheS5sZW5ndGg7IGk8bGVuOyBpKyspIHtcblx0XHRcdGVsc1t4XS5jbGFzc0xpc3QucmVtb3ZlKGNsYXNzQXJyYXlbaV0pO1xuXHRcdH1cblx0fVxufTtcblxuXG5cbnByb3RvLmdldERvd25sb2FkTGluayA9IGZ1bmN0aW9uKGZvbGRlciwgemlwZmlsZSkge1xuXHR2YXIgYSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2hyZWYnLCAnL2F1ZGlvLycrZm9sZGVyKycvJyt6aXBmaWxlKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgJ2ljb24tZG93bmxvYWQnKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2Rvd25sb2FkJywgemlwZmlsZSk7XG5cdFxuXHR2YXIgbGFiZWwgPSBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZSgnRG93bmxvYWQnKTtcblx0YS5hcHBlbmRDaGlsZChsYWJlbCk7XG5cdFxuXHRyZXR1cm4gYTtcbn07XG5cblxuXG5wcm90by5nZXRQcm9ncmFtTGluayA9IGZ1bmN0aW9uKGxpbmspIHtcblx0dmFyIGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG5cdGEuc2V0QXR0cmlidXRlKCdocmVmJywgJy9wcm9ncmFtcy8nK2xpbmspO1xuXHRhLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnaWNvbi1kb2N1bWVudC1ibGFuaycpO1xuXHRcblx0dmFyIGxhYmVsID0gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUoJ1Byb2dyYW0nKTtcblx0YS5hcHBlbmRDaGlsZChsYWJlbCk7XG5cdFxuXHRyZXR1cm4gYTtcbn07XG5cblxuXG5wcm90by5nZXRQaG90b0xpbmsgPSBmdW5jdGlvbihwaG90bykge1xuXHR2YXIgYSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2hyZWYnLCAnIycpO1xuXHRhLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnaWNvbi1waWN0dXJlJyk7XG5cdGEuc2V0QXR0cmlidXRlKCdkYXRhLXNob3ctcGhvdG8nLCAnL3BvcnRyYWl0cy8nK3Bob3RvKTtcblx0XG5cdGEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKXtcblx0XHRlLnByZXZlbnREZWZhdWx0KCk7XG5cdFx0XG5cdFx0dGhpcy5waWN0dXJlX2ZyYW1lX2ltZy5zcmMgPSAnL2ltZ3MvcG9ydHJhaXRzLycrIHBob3RvO1xuXHRcdHRoaXMucGljdHVyZV9mcmFtZS5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG5cdH0uYmluZCh0aGlzKSk7XG5cdFxuXHR2YXIgbGFiZWwgPSBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZSgnUGhvdG8nKTtcblx0YS5hcHBlbmRDaGlsZChsYWJlbCk7XG5cdFxuXHRyZXR1cm4gYTtcbn07XG5cbnByb3RvLmdldFZpZGVvTGluayA9IGZ1bmN0aW9uKHZpZGVvKSB7XG5cdHZhciBhID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYScpO1xuXHRhLnNldEF0dHJpYnV0ZSgnaHJlZicsIHZpZGVvKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2NsYXNzJywgJ2ljb24tdmlkZW8nKTtcblx0XG5cdHZhciBsYWJlbCA9IGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKCdWaWRlbycpO1xuXHRhLmFwcGVuZENoaWxkKGxhYmVsKTtcblx0XG5cdHJldHVybiBhO1xufTtcblxuXG5cbnByb3RvLl9nZXRMaXN0RXh0cmFzID0gZnVuY3Rpb24obGlzdCkge1xuXHRcblx0dmFyIHRlc3RzID0ge1xuXHRcdHByb2dyYW06ICEhbGlzdC5wcm9ncmFtLFxuXHRcdHBob3RvOiAhIWxpc3QucGhvdG8sXG5cdFx0dmlkZW86ICEhbGlzdC52aWRlbyxcblx0XHRpbnZpdGF0aW9uOiAhIWxpc3QuaW52aXRhdGlvbixcblx0XHRkb3dubG9hZDogdGhpcy5vcHRpb25zLmRvd25sb2FkICYmICEhbGlzdC5kb3dubG9hZFxuXHR9O1xuXHRcblx0aWYgKHRoaXMuX3Rlc3RDb25kaXRpb25zKHRlc3RzKSkge1xuXHRcblx0XHR2YXIgZGl2ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG5cdFx0ZGl2LnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAncGxheWxpc3RfZXh0cmFzJyk7XG5cdFx0XG5cdFx0aWYodGVzdHMucHJvZ3JhbSl7IGRpdi5hcHBlbmRDaGlsZCggdGhpcy5nZXRQcm9ncmFtTGluayhsaXN0LnByb2dyYW0pICk7IH1cblx0XHRcblx0XHRpZih0ZXN0cy5waG90byl7IGRpdi5hcHBlbmRDaGlsZCggdGhpcy5nZXRQaG90b0xpbmsobGlzdC5waG90bykgKTsgfVxuXHRcdFxuXHRcdGlmKHRlc3RzLnZpZGVvKXsgZGl2LmFwcGVuZENoaWxkKCB0aGlzLmdldFZpZGVvTGluayhsaXN0LnZpZGVvKSApOyB9XG5cdFx0XG5cdFx0aWYodGVzdHMuZG93bmxvYWQpeyBkaXYuYXBwZW5kQ2hpbGQoIHRoaXMuZ2V0RG93bmxvYWRMaW5rKGxpc3QuZm9sZGVyLCBsaXN0LmRvd25sb2FkKSApOyB9XG5cdFx0XG5cdFx0cmV0dXJuIGRpdjtcblx0XHRcblx0fSBlbHNlIHtcblx0XHRyZXR1cm4gbnVsbDtcblx0fVxufTtcblxuXG5cbnByb3RvLl9nZXRMaXN0TGkgPSBmdW5jdGlvbihsaXN0LCBpZHgpIHtcblx0dmFyIGxpID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGknKTtcblx0bGkuc2V0QXR0cmlidXRlKCdkYXRhLXBsYXlsaXN0LXRyaWdnZXInLCBpZHgpO1xuXHRcblx0aWYoaWR4PT10aGlzLmN1cl9saXN0KXtcblx0XHRsaS5jbGFzc0xpc3QuYWRkKCdzZWxlY3RlZCcpO1xuXHR9XG5cdFxuXHR2YXIgc3BhbiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcblx0dmFyIHR4dCA9IGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKGxpc3QucGxheWxpc3RfbmFtZSk7XG5cdHNwYW4uYXBwZW5kQ2hpbGQodHh0KTtcblx0bGkuYXBwZW5kQ2hpbGQoc3Bhbik7XG5cdFxuXHR2YXIgcGFyZW50ID0gdGhpcztcblx0XG5cdGxpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24oZSkge1xuXHRcdHBhcmVudC5fbGlzdEJ0bkNsaWNrKHRoaXMsIHBhcmVudCk7XG5cdH0pO1xuXHRcblx0cmV0dXJuIGxpO1xufTtcblxuXG5cbnByb3RvLl9nZXRTb25nTGkgPSBmdW5jdGlvbihzb25nLCBpZHgpIHtcblx0dmFyIGxpID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnbGknKTtcblx0bGkuc2V0QXR0cmlidXRlKCdkYXRhLXNvbmcnLCBpZHgpO1xuXHRcblx0dmFyIHNwYW4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG5cdHZhciB0eHQgPSBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZShzb25nLnRpdGxlKTtcblx0dmFyIGRpdiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuXHRkaXYuY2xhc3NMaXN0LmFkZCgncHJvZ3Jlc3NfYmFyJyk7XG5cdHNwYW4uYXBwZW5kQ2hpbGQodHh0KTtcblx0bGkuYXBwZW5kQ2hpbGQoc3Bhbik7XG5cdGxpLmFwcGVuZENoaWxkKGRpdik7XG5cdFxuXHR2YXIgcGFyZW50ID0gdGhpcztcblx0XG5cdGxpLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgZnVuY3Rpb24oZSl7XG5cdFx0cGFyZW50Ll9zb25nQnRuQ2xpY2sodGhpcywgcGFyZW50KTtcblx0fSk7XG5cdFxuXHRyZXR1cm4gbGk7XG59O1xuXG5cblxucHJvdG8uX2xpc3RCdG5DbGljayA9IGZ1bmN0aW9uKGJ0biwgcGFyZW50KSB7XG5cdHBhcmVudC5fY2xlYXJDbGFzc2VzKCdbZGF0YS1wbGF5bGlzdC10cmlnZ2VyXScsIFsnc2VsZWN0ZWQnXSk7XG5cdHBhcmVudC5fY2xlYXJDbGFzc2VzKCcucGxheWxpc3QnLCBbJ3NlbGVjdGVkJ10pO1xuXHRcblx0cGFyZW50LmN1cl9saXN0ID0gYnRuLmdldEF0dHJpYnV0ZSgnZGF0YS1wbGF5bGlzdC10cmlnZ2VyJyk7XG5cblx0YnRuLmNsYXNzTGlzdC5hZGQoJ3NlbGVjdGVkJyk7XG5cdGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5wbGF5bGlzdFtkYXRhLXBsYXlsaXN0PVwiJysgcGFyZW50LmN1cl9saXN0ICsnXCJdJykuY2xhc3NMaXN0LmFkZCgnc2VsZWN0ZWQnKTtcbn07XG5cblxuXG5wcm90by5fc29uZ0FuYWx5dGljcyA9IGZ1bmN0aW9uKHNvbmdfY29vcmQsIGFjdGlvbil7XG5cdGlmKHdpbmRvdy5nYSkge1xuXHRcdGdhKCdzZW5kJywge1xuXHRcdFx0aGl0VHlwZTogJ2V2ZW50Jyxcblx0XHRcdGV2ZW50Q2F0ZWdvcnk6ICdNdXNpYyBQbGF5ZXInLFxuXHRcdFx0ZXZlbnRBY3Rpb246IGFjdGlvbixcblx0XHRcdGV2ZW50TGFiZWw6IHRoaXMucGxheWxpc3RzW3NvbmdfY29vcmRbMF1dLnNvbmdzW3NvbmdfY29vcmRbMV1dLnRpdGxlLFxuXHRcdFx0ZXZlbnRWYWx1ZTogc29uZ19jb29yZFswXVxuXHRcdH0pO1xuXHR9XG59O1xuXG5cblxucHJvdG8uX3NvbmdCdG5DbGljayA9IGZ1bmN0aW9uKGJ0biwgcGFyZW50KSB7XG5cdHZhciBpZHggPSBidG4uZ2V0QXR0cmlidXRlKCdkYXRhLXNvbmcnKTtcblx0dmFyIHByb2dyZXNzX2JhciA9IGJ0bi5xdWVyeVNlbGVjdG9yKCcucHJvZ3Jlc3NfYmFyJyk7XG5cdHZhciBwbGF5bGlzdCA9IHBhcmVudC5wbGF5bGlzdHNbcGFyZW50LmN1cl9saXN0XTtcblx0dmFyIHNvbmcgPSBwbGF5bGlzdC5zb25nc1tpZHhdO1xuXHRcblx0aWYoc29uZy5hdWRpbyA9PT0gdW5kZWZpbmVkKXtcblx0XHR2YXIgcGF0aCA9IHRoaXMuYXVkaW9fZm9sZGVyICsnLycrIHBsYXlsaXN0LmZvbGRlciArJy8nKyBzb25nLmZpbGVuYW1lO1xuXHRcdHNvbmcuYXVkaW8gPSBuZXcgU29uZyhwYXRoKTtcblx0fVxuXHRcblx0aWYoYnRuLmNsYXNzTGlzdC5jb250YWlucygncGF1c2VkJykpeyAvLyB1bnBhdXNlIHNvbmdcblx0XHRcblx0XHRzb25nLmF1ZGlvLnBsYXkoKTtcblx0XHRidG4uY2xhc3NMaXN0LnJlbW92ZSgncGF1c2VkJyk7XG5cdFx0dGhpcy5fdXBkYXRlUGxheWhlYWQocHJvZ3Jlc3NfYmFyLCBzb25nLmF1ZGlvKTtcblx0XHRcblx0fSBlbHNlIHtcblx0XHRpZihidG4uY2xhc3NMaXN0LmNvbnRhaW5zKCdwbGF5aW5nJykpeyAvLyBwYXVzZSBzb25nXG5cdFx0XHRcblx0XHRcdHNvbmcuYXVkaW8ucGF1c2UoKTtcblx0XHRcdGJ0bi5jbGFzc0xpc3QuYWRkKCdwYXVzZWQnKTtcblx0XHRcdGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMuYW5pbWF0b3IpO1xuXHRcdFx0XG5cdFx0fSBlbHNlIHsgLy8gcGxheSBuZXcgc29uZ1xuXHRcdFx0XG5cdFx0XHRpZihwYXJlbnQuY3VyX3NvbmcubGVuZ3RoPjEpe1xuXHRcdFx0XHRwYXJlbnQucGxheWxpc3RzW3RoaXMuY3VyX3NvbmdbMF1dLnNvbmdzW3RoaXMuY3VyX3NvbmdbMV1dLmF1ZGlvLnN0b3AoKTtcblx0XHRcdFx0Y2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5hbmltYXRvcik7XG5cdFx0XHR9XG5cdFx0XHRcblx0XHRcdHBhcmVudC5fY2xlYXJDbGFzc2VzKCdbZGF0YS1zb25nXScsIFsncGxheWluZycsICdwYXVzZWQnXSk7XG5cdFx0XHRcblx0XHRcdHBhcmVudC5jdXJfc29uZyA9IFtwYXJlbnQuY3VyX2xpc3QsIGlkeF07XG5cdFx0XHRcblx0XHRcdHNvbmcuYXVkaW8ucGxheSgpO1xuXHRcdFx0XG5cdFx0XHR0aGlzLl9zb25nQW5hbHl0aWNzKHBhcmVudC5jdXJfc29uZywgJ3BsYXknKTtcblx0XHRcdFxuXHRcdFx0YnRuLmNsYXNzTGlzdC5hZGQoJ3BsYXlpbmcnKTtcblx0XHRcdHRoaXMuX3VwZGF0ZVBsYXloZWFkKHByb2dyZXNzX2Jhciwgc29uZy5hdWRpbyk7XG5cdFx0fVxuXHR9XG59XG5cblxuXG5wcm90by5fc29uZ0VuZGVkID0gZnVuY3Rpb24oKSB7XG5cdHRoaXMuX3NvbmdBbmFseXRpY3ModGhpcy5jdXJfc29uZywgJ2NvbXBsZXRlJyk7XG5cdFxuXHR0aGlzLl9jbGVhckNsYXNzZXMoJ1tkYXRhLXNvbmddJywgWydwbGF5aW5nJywgJ3BhdXNlZCddKTtcblx0XG5cdGlmICh0aGlzLl9hZHZhbmNlUGxheWxpc3QoKSkge1xuXHRcdHRoaXMuX3NvbmdCdG5DbGljayh0aGlzLnNvbmdzX2Rpdi5xdWVyeVNlbGVjdG9yKCdbZGF0YS1wbGF5bGlzdD1cIicrIHRoaXMuY3VyX3NvbmdbMF0gKydcIl0gW2RhdGEtc29uZz1cIicrIHRoaXMuY3VyX3NvbmdbMV0gKydcIl0nKSwgdGhpcyk7XG5cdH1cbn07XG5cblxuXG5wcm90by5fdGVzdENvbmRpdGlvbnMgPSBmdW5jdGlvbihsaXN0KSB7XG5cdHZhciB0ZXN0ID0gZmFsc2U7XG5cdFxuXHR3aGlsZSAodGVzdD09ZmFsc2UpIHtcblx0XHRmb3IgKHZhciBjb25kIGluIGxpc3QpIHtcblx0XHRcdGlmIChsaXN0W2NvbmRdKSB7XG5cdFx0XHRcdHRlc3QgPSB0cnVlO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRicmVhaztcblx0fVxuXHRcblx0cmV0dXJuIHRlc3Q7XG59O1xuXG5cblxucHJvdG8uX3VwZGF0ZVBsYXloZWFkID0gZnVuY3Rpb24oZWwsIHNvbmcpIHtcblx0aWYoc29uZy5lbmRlZCgpKSB7XG5cdFx0Y2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5hbmltYXRvcik7XG5cdFx0dGhpcy5fc29uZ0VuZGVkKCk7XG5cdH0gZWxzZSB7XG5cdFx0ZWwuc3R5bGUud2lkdGggPSBzb25nLmdldFBlcmNlbnRQbGF5ZWQoKSArICclJztcblx0XHRcblx0XHR0aGlzLmFuaW1hdG9yID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZ1bmN0aW9uKCl7XG5cdFx0XHR0aGlzLl91cGRhdGVQbGF5aGVhZChlbCwgc29uZyk7XG5cdFx0fS5iaW5kKHRoaXMpKTtcblx0XG5cdH1cbn07XG5cblxuXG5tb2R1bGUuZXhwb3J0cyA9IFBsYXllclVJO1xuXG5cblxuXG4iLCIndXNlIHN0cmljdCc7XG5cbmZ1bmN0aW9uIFNvbmcodXJsKSB7XG5cdHRoaXMuc29uZyA9IG5ldyBBdWRpbyh1cmwpO1xufVxuXG52YXIgcHJvdG8gPSBTb25nLnByb3RvdHlwZTtcblxuXG5cbi8vIOKAouKAouKAouKAouKAouKAouKAouKAouKAouKAolxuLy8gUFVCTElDIE1FVEhPRFNcbi8vIOKAouKAouKAouKAouKAouKAouKAouKAouKAouKAolxuXG5wcm90by5lbmRlZCA9IGZ1bmN0aW9uKCl7XG5cdHJldHVybiB0aGlzLnNvbmcuZW5kZWQ7XG59O1xuXG5cblxucHJvdG8uZ2V0UGVyY2VudFBsYXllZCA9IGZ1bmN0aW9uKCkge1xuXHRyZXR1cm4gdGhpcy5zb25nLmN1cnJlbnRUaW1lIC8gdGhpcy5zb25nLmR1cmF0aW9uICogMTAwO1xufTtcblxuXG5cbnByb3RvLnBhdXNlID0gZnVuY3Rpb24oKSB7XG5cdHRoaXMuc29uZy5wYXVzZSgpO1xufTtcblxuXG5cbnByb3RvLnBsYXkgPSBmdW5jdGlvbigpIHtcblx0dGhpcy5zb25nLnBsYXkoKTtcbn07XG5cblxuXG5wcm90by5zdG9wID0gZnVuY3Rpb24oKSB7XG5cdHRoaXMuc29uZy5wYXVzZSgpO1xuXHR0aGlzLnNvbmcuY3VycmVudFRpbWUgPSAwO1xufTtcblxuXG5cbm1vZHVsZS5leHBvcnRzID0gU29uZztcdCJdfQ==
