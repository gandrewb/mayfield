(function e(t,n,r){function s(o,u){if(!n[o]){if(!t[o]){var a=typeof require=="function"&&require;if(!u&&a)return a(o,!0);if(i)return i(o,!0);var f=new Error("Cannot find module '"+o+"'");throw f.code="MODULE_NOT_FOUND",f}var l=n[o]={exports:{}};t[o][0].call(l.exports,function(e){var n=t[o][1][e];return s(n?n:e)},l,l.exports,e,t,n,r)}return n[o].exports}var i=typeof require=="function"&&require;for(var o=0;o<r.length;o++)s(r[o]);return s})({1:[function(require,module,exports){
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





},{"./Song":2}],2:[function(require,module,exports){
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
},{}],3:[function(require,module,exports){
'use strict';

var PlayerUI = require('./modules/PlayerUI');
var MusicPlayer;

var main = {
	
	init: function(){
		this.load_playlists();
		
		this.init_analytics();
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



	analyticsEvent: function(options){
		options.hitType = 'event';
		
		if(window.ga) { 
			ga('send', options);
		}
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



	load_playlists: function() {
		this.ajax({
			url: '/audio/library.json',
			type: 'GET',
			done: function(data){
				var el = document.getElementById('audio_player');
				
				MusicPlayer = new PlayerUI(el, {show_all: true, download: true}, JSON.parse(data));
				MusicPlayer.populateLists();
			}
		});
	}
};

main.init();
},{"./modules/PlayerUI":1}]},{},[3])
//# sourceMappingURL=data:application/json;charset:utf-8;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbIm5vZGVfbW9kdWxlcy9icm93c2VyLXBhY2svX3ByZWx1ZGUuanMiLCJzcmMvanMvbW9kdWxlcy9QbGF5ZXJVSS5qcyIsInNyYy9qcy9tb2R1bGVzL1NvbmcuanMiLCJzcmMvanMvbXVzaWMuanMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUE7QUNBQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTs7QUMxWEE7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7O0FDN0NBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EiLCJmaWxlIjoiZ2VuZXJhdGVkLmpzIiwic291cmNlUm9vdCI6IiIsInNvdXJjZXNDb250ZW50IjpbIihmdW5jdGlvbiBlKHQsbixyKXtmdW5jdGlvbiBzKG8sdSl7aWYoIW5bb10pe2lmKCF0W29dKXt2YXIgYT10eXBlb2YgcmVxdWlyZT09XCJmdW5jdGlvblwiJiZyZXF1aXJlO2lmKCF1JiZhKXJldHVybiBhKG8sITApO2lmKGkpcmV0dXJuIGkobywhMCk7dmFyIGY9bmV3IEVycm9yKFwiQ2Fubm90IGZpbmQgbW9kdWxlICdcIitvK1wiJ1wiKTt0aHJvdyBmLmNvZGU9XCJNT0RVTEVfTk9UX0ZPVU5EXCIsZn12YXIgbD1uW29dPXtleHBvcnRzOnt9fTt0W29dWzBdLmNhbGwobC5leHBvcnRzLGZ1bmN0aW9uKGUpe3ZhciBuPXRbb11bMV1bZV07cmV0dXJuIHMobj9uOmUpfSxsLGwuZXhwb3J0cyxlLHQsbixyKX1yZXR1cm4gbltvXS5leHBvcnRzfXZhciBpPXR5cGVvZiByZXF1aXJlPT1cImZ1bmN0aW9uXCImJnJlcXVpcmU7Zm9yKHZhciBvPTA7bzxyLmxlbmd0aDtvKyspcyhyW29dKTtyZXR1cm4gc30pIiwiJ3VzZSBzdHJpY3QnO1xuXG5cbnZhciBTb25nID0gcmVxdWlyZSgnLi9Tb25nJyk7XG5cbmZ1bmN0aW9uIFBsYXllclVJKHBhcmVudF9lbCwgb3B0aW9ucywgZGF0YSkge1xuXHR0aGlzLmVsID0gcGFyZW50X2VsO1xuXHR0aGlzLm9wdGlvbnMgPSB7XG5cdFx0c2hvd19hbGw6IG9wdGlvbnMuc2hvd19hbGwgfHwgZmFsc2UsXG5cdFx0ZG93bmxvYWQ6IG9wdGlvbnMuZG93bmxvYWQgfHwgZmFsc2Vcblx0fTtcblx0XG5cdHRoaXMubGlzdF91bCA9IHRoaXMuZWwucXVlcnlTZWxlY3RvcignW2RhdGEtcGxheWxpc3QtY29udGFpbmVyXScpO1xuXHR0aGlzLnNvbmdzX2RpdiA9IHRoaXMuZWwucXVlcnlTZWxlY3RvcignW2RhdGEtc29uZy1jb250YWluZXJdJyk7XG5cdFxuXHR0aGlzLnBpY3R1cmVfZnJhbWUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGljdHVyZV9mcmFtZScpO1xuXHR0aGlzLnBpY3R1cmVfZnJhbWVfaW1nID0gdGhpcy5waWN0dXJlX2ZyYW1lLnF1ZXJ5U2VsZWN0b3IoJ2ltZycpO1xuXHRcblx0dGhpcy5jbG9zZV9waWN0dXJlX2ZyYW1lID0gdGhpcy5waWN0dXJlX2ZyYW1lLnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWNsb3NlLW1vZGFsPVwicGljdHVyZV9mcmFtZVwiXScpO1xuXHR0aGlzLmNsb3NlX3BpY3R1cmVfZnJhbWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKXtcblx0XHR0aGlzLnBpY3R1cmVfZnJhbWUuY2xhc3NMaXN0LnJlbW92ZSgndmlzaWJsZScpO1xuXHR9LmJpbmQodGhpcykpO1xuXHRcblx0dGhpcy5hdWRpb19mb2xkZXIgPSBkYXRhLmF1ZGlvX2ZvbGRlcjtcblx0dGhpcy5wbGF5bGlzdHMgPSBkYXRhLnBsYXlsaXN0cztcblxuXHR0aGlzLmN1cl9saXN0ID0gMDtcblx0dGhpcy5jdXJfc29uZyA9IFtdO1xufVxuXG52YXIgcHJvdG8gPSBQbGF5ZXJVSS5wcm90b3R5cGU7XG5cblxuXG4vLyDigKLigKLigKLigKLigKLigKLigKLigKLigKLigKJcbi8vIFBVQkxJQyBNRVRIT0RTXG4vLyDigKLigKLigKLigKLigKLigKLigKLigKLigKLigKJcblxucHJvdG8ucG9wdWxhdGVMaXN0cyA9IGZ1bmN0aW9uKCkge1xuXHR0aGlzLmxpc3RfdWwuaW5uZXJIVE1MID0gJyc7XG5cdFxuXHRmb3IodmFyIHg9MCwgbD10aGlzLnBsYXlsaXN0cy5sZW5ndGg7IHg8bDsgeCsrKSB7XG5cdFx0dmFyIGxpc3QgPSB0aGlzLnBsYXlsaXN0c1t4XTtcblx0XHR2YXIgbGkgPSB0aGlzLl9nZXRMaXN0TGkobGlzdCwgeCk7XG5cdFx0dGhpcy5saXN0X3VsLmFwcGVuZENoaWxkKGxpKTtcblx0XHRcblx0XHR0aGlzLnBvcHVsYXRlU29uZ3MoeCk7XG5cdH1cbn07XG5cblxuXG5wcm90by5wb3B1bGF0ZVNvbmdzID0gZnVuY3Rpb24obGlzdF9pZHgpIHtcblx0dmFyIGRpdiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuXHRkaXYuY2xhc3NMaXN0LmFkZCgncGxheWxpc3QnKTtcblx0ZGl2LnNldEF0dHJpYnV0ZSgnZGF0YS1wbGF5bGlzdCcsIGxpc3RfaWR4KTtcblx0XG5cdGlmKHRoaXMuY3VyX2xpc3Q9PT1saXN0X2lkeCkge1xuXHRcdGRpdi5jbGFzc0xpc3QuYWRkKCdzZWxlY3RlZCcpO1xuXHR9XG5cdFxuXHR2YXIgdWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd1bCcpO1xuXHRkaXYuYXBwZW5kQ2hpbGQodWwpO1xuXHRcblx0dmFyIHBsYXlsaXN0ID0gdGhpcy5wbGF5bGlzdHNbbGlzdF9pZHhdO1xuXHR2YXIgc29uZ19saXN0ID0gcGxheWxpc3Quc29uZ3M7XG5cdFxuXHRmb3IodmFyIHg9MCwgbD1zb25nX2xpc3QubGVuZ3RoOyB4PGw7IHgrKykge1xuXHRcdHZhciBzb25nID0gc29uZ19saXN0W3hdO1xuXHRcdFxuXHRcdGlmKHRoaXMub3B0aW9ucy5zaG93X2FsbCB8fCBzb25nLm1ha2VfcHVibGljKXtcblx0XHRcdHZhciBsaSA9IHRoaXMuX2dldFNvbmdMaShzb25nLCB4KTtcblx0XHRcdHVsLmFwcGVuZENoaWxkKGxpKTtcblx0XHR9XG5cdH1cblx0XG5cdHZhciBsaXN0RXh0cmFzID0gdGhpcy5fZ2V0TGlzdEV4dHJhcyhwbGF5bGlzdCk7XG5cdGlmIChsaXN0RXh0cmFzKSB7IGRpdi5hcHBlbmRDaGlsZChsaXN0RXh0cmFzKTsgfVxuXHRcblx0dGhpcy5zb25nc19kaXYuYXBwZW5kQ2hpbGQoZGl2KTtcbn07XG5cblxuLy8g4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCiXG4vLyBQUklWQVRFIE1FVEhPRFNcbi8vIOKAouKAouKAouKAouKAouKAouKAouKAouKAouKAolxuXG5wcm90by5fYWR2YW5jZVBsYXlsaXN0ID0gZnVuY3Rpb24oKXtcblx0aWYgKHRoaXMuY3VyX3NvbmdbMV0gPCB0aGlzLnBsYXlsaXN0c1t0aGlzLmN1cl9zb25nWzBdXS5zb25ncy5sZW5ndGgtMSkge1xuXHRcdHRoaXMuY3VyX3NvbmdbMV0rKztcblx0XHRcblx0XHR2YXIgc29uZyA9IHRoaXMucGxheWxpc3RzW3RoaXMuY3VyX3NvbmdbMF1dLnNvbmdzW3RoaXMuY3VyX3NvbmdbMV1dO1xuXHRcdFxuXHRcdGlmKHRoaXMub3B0aW9ucy5zaG93X2FsbCB8fCBzb25nLm1ha2VfcHVibGljKSB7XG5cdFx0XHRyZXR1cm4gdHJ1ZTtcblx0XHR9IGVsc2Uge1xuXHRcdFx0cmV0dXJuIHRoaXMuX2FkdmFuY2VQbGF5bGlzdCgpO1xuXHRcdH1cblx0XHRcblx0fSBlbHNlIHtcblx0XHRyZXR1cm4gZmFsc2U7XG5cdH1cbn07XG5cblxuXG5wcm90by5fY2xlYXJDbGFzc2VzID0gZnVuY3Rpb24oc2VsZWN0b3IsIGNsYXNzQXJyYXkpIHtcblx0dmFyIGVscyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoc2VsZWN0b3IpO1xuXHRmb3IodmFyIHg9MCwgbD1lbHMubGVuZ3RoOyB4PGw7IHgrKyl7XG5cdFx0Zm9yKHZhciBpPTAsIGxlbj1jbGFzc0FycmF5Lmxlbmd0aDsgaTxsZW47IGkrKykge1xuXHRcdFx0ZWxzW3hdLmNsYXNzTGlzdC5yZW1vdmUoY2xhc3NBcnJheVtpXSk7XG5cdFx0fVxuXHR9XG59O1xuXG5cblxucHJvdG8uZ2V0RG93bmxvYWRMaW5rID0gZnVuY3Rpb24oZm9sZGVyLCB6aXBmaWxlKSB7XG5cdHZhciBhID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYScpO1xuXHRhLnNldEF0dHJpYnV0ZSgnaHJlZicsICcvYXVkaW8vJytmb2xkZXIrJy8nK3ppcGZpbGUpO1xuXHRhLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnaWNvbi1kb3dubG9hZCcpO1xuXHRhLnNldEF0dHJpYnV0ZSgnZG93bmxvYWQnLCB6aXBmaWxlKTtcblx0XG5cdHZhciBsYWJlbCA9IGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKCdEb3dubG9hZCcpO1xuXHRhLmFwcGVuZENoaWxkKGxhYmVsKTtcblx0XG5cdHJldHVybiBhO1xufTtcblxuXG5cbnByb3RvLmdldFByb2dyYW1MaW5rID0gZnVuY3Rpb24obGluaykge1xuXHR2YXIgYSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2EnKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2hyZWYnLCAnL3Byb2dyYW1zLycrbGluayk7XG5cdGEuc2V0QXR0cmlidXRlKCdjbGFzcycsICdpY29uLWRvY3VtZW50LWJsYW5rJyk7XG5cdFxuXHR2YXIgbGFiZWwgPSBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZSgnUHJvZ3JhbScpO1xuXHRhLmFwcGVuZENoaWxkKGxhYmVsKTtcblx0XG5cdHJldHVybiBhO1xufTtcblxuXG5cbnByb3RvLmdldFBob3RvTGluayA9IGZ1bmN0aW9uKHBob3RvKSB7XG5cdHZhciBhID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYScpO1xuXHRhLnNldEF0dHJpYnV0ZSgnaHJlZicsICcjJyk7XG5cdGEuc2V0QXR0cmlidXRlKCdjbGFzcycsICdpY29uLXBpY3R1cmUnKTtcblx0YS5zZXRBdHRyaWJ1dGUoJ2RhdGEtc2hvdy1waG90bycsICcvcG9ydHJhaXRzLycrcGhvdG8pO1xuXHRcblx0YS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGZ1bmN0aW9uKGUpe1xuXHRcdGUucHJldmVudERlZmF1bHQoKTtcblx0XHRcblx0XHR0aGlzLnBpY3R1cmVfZnJhbWVfaW1nLnNyYyA9ICcvaW1ncy9wb3J0cmFpdHMvJysgcGhvdG87XG5cdFx0dGhpcy5waWN0dXJlX2ZyYW1lLmNsYXNzTGlzdC5hZGQoJ3Zpc2libGUnKTtcblx0fS5iaW5kKHRoaXMpKTtcblx0XG5cdHZhciBsYWJlbCA9IGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKCdQaG90bycpO1xuXHRhLmFwcGVuZENoaWxkKGxhYmVsKTtcblx0XG5cdHJldHVybiBhO1xufTtcblxucHJvdG8uZ2V0VmlkZW9MaW5rID0gZnVuY3Rpb24odmlkZW8pIHtcblx0dmFyIGEgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdhJyk7XG5cdGEuc2V0QXR0cmlidXRlKCdocmVmJywgdmlkZW8pO1xuXHRhLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnaWNvbi12aWRlbycpO1xuXHRcblx0dmFyIGxhYmVsID0gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUoJ1ZpZGVvJyk7XG5cdGEuYXBwZW5kQ2hpbGQobGFiZWwpO1xuXHRcblx0cmV0dXJuIGE7XG59O1xuXG5cblxucHJvdG8uX2dldExpc3RFeHRyYXMgPSBmdW5jdGlvbihsaXN0KSB7XG5cdFxuXHR2YXIgdGVzdHMgPSB7XG5cdFx0cHJvZ3JhbTogISFsaXN0LnByb2dyYW0sXG5cdFx0cGhvdG86ICEhbGlzdC5waG90byxcblx0XHR2aWRlbzogISFsaXN0LnZpZGVvLFxuXHRcdGludml0YXRpb246ICEhbGlzdC5pbnZpdGF0aW9uLFxuXHRcdGRvd25sb2FkOiB0aGlzLm9wdGlvbnMuZG93bmxvYWQgJiYgISFsaXN0LmRvd25sb2FkXG5cdH07XG5cdFxuXHRpZiAodGhpcy5fdGVzdENvbmRpdGlvbnModGVzdHMpKSB7XG5cdFxuXHRcdHZhciBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcblx0XHRkaXYuc2V0QXR0cmlidXRlKCdjbGFzcycsICdwbGF5bGlzdF9leHRyYXMnKTtcblx0XHRcblx0XHRpZih0ZXN0cy5wcm9ncmFtKXsgZGl2LmFwcGVuZENoaWxkKCB0aGlzLmdldFByb2dyYW1MaW5rKGxpc3QucHJvZ3JhbSkgKTsgfVxuXHRcdFxuXHRcdGlmKHRlc3RzLnBob3RvKXsgZGl2LmFwcGVuZENoaWxkKCB0aGlzLmdldFBob3RvTGluayhsaXN0LnBob3RvKSApOyB9XG5cdFx0XG5cdFx0aWYodGVzdHMudmlkZW8peyBkaXYuYXBwZW5kQ2hpbGQoIHRoaXMuZ2V0VmlkZW9MaW5rKGxpc3QudmlkZW8pICk7IH1cblx0XHRcblx0XHRpZih0ZXN0cy5kb3dubG9hZCl7IGRpdi5hcHBlbmRDaGlsZCggdGhpcy5nZXREb3dubG9hZExpbmsobGlzdC5mb2xkZXIsIGxpc3QuZG93bmxvYWQpICk7IH1cblx0XHRcblx0XHRyZXR1cm4gZGl2O1xuXHRcdFxuXHR9IGVsc2Uge1xuXHRcdHJldHVybiBudWxsO1xuXHR9XG59O1xuXG5cblxucHJvdG8uX2dldExpc3RMaSA9IGZ1bmN0aW9uKGxpc3QsIGlkeCkge1xuXHR2YXIgbGkgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdsaScpO1xuXHRsaS5zZXRBdHRyaWJ1dGUoJ2RhdGEtcGxheWxpc3QtdHJpZ2dlcicsIGlkeCk7XG5cdFxuXHRpZihpZHg9PXRoaXMuY3VyX2xpc3Qpe1xuXHRcdGxpLmNsYXNzTGlzdC5hZGQoJ3NlbGVjdGVkJyk7XG5cdH1cblx0XG5cdHZhciBzcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuXHR2YXIgdHh0ID0gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUobGlzdC5wbGF5bGlzdF9uYW1lKTtcblx0c3Bhbi5hcHBlbmRDaGlsZCh0eHQpO1xuXHRsaS5hcHBlbmRDaGlsZChzcGFuKTtcblx0XG5cdHZhciBwYXJlbnQgPSB0aGlzO1xuXHRcblx0bGkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKSB7XG5cdFx0cGFyZW50Ll9saXN0QnRuQ2xpY2sodGhpcywgcGFyZW50KTtcblx0fSk7XG5cdFxuXHRyZXR1cm4gbGk7XG59O1xuXG5cblxucHJvdG8uX2dldFNvbmdMaSA9IGZ1bmN0aW9uKHNvbmcsIGlkeCkge1xuXHR2YXIgbGkgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdsaScpO1xuXHRsaS5zZXRBdHRyaWJ1dGUoJ2RhdGEtc29uZycsIGlkeCk7XG5cdFxuXHR2YXIgc3BhbiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcblx0dmFyIHR4dCA9IGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKHNvbmcudGl0bGUpO1xuXHR2YXIgZGl2ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG5cdGRpdi5jbGFzc0xpc3QuYWRkKCdwcm9ncmVzc19iYXInKTtcblx0c3Bhbi5hcHBlbmRDaGlsZCh0eHQpO1xuXHRsaS5hcHBlbmRDaGlsZChzcGFuKTtcblx0bGkuYXBwZW5kQ2hpbGQoZGl2KTtcblx0XG5cdHZhciBwYXJlbnQgPSB0aGlzO1xuXHRcblx0bGkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBmdW5jdGlvbihlKXtcblx0XHRwYXJlbnQuX3NvbmdCdG5DbGljayh0aGlzLCBwYXJlbnQpO1xuXHR9KTtcblx0XG5cdHJldHVybiBsaTtcbn07XG5cblxuXG5wcm90by5fbGlzdEJ0bkNsaWNrID0gZnVuY3Rpb24oYnRuLCBwYXJlbnQpIHtcblx0cGFyZW50Ll9jbGVhckNsYXNzZXMoJ1tkYXRhLXBsYXlsaXN0LXRyaWdnZXJdJywgWydzZWxlY3RlZCddKTtcblx0cGFyZW50Ll9jbGVhckNsYXNzZXMoJy5wbGF5bGlzdCcsIFsnc2VsZWN0ZWQnXSk7XG5cdFxuXHRwYXJlbnQuY3VyX2xpc3QgPSBidG4uZ2V0QXR0cmlidXRlKCdkYXRhLXBsYXlsaXN0LXRyaWdnZXInKTtcblxuXHRidG4uY2xhc3NMaXN0LmFkZCgnc2VsZWN0ZWQnKTtcblx0ZG9jdW1lbnQucXVlcnlTZWxlY3RvcignLnBsYXlsaXN0W2RhdGEtcGxheWxpc3Q9XCInKyBwYXJlbnQuY3VyX2xpc3QgKydcIl0nKS5jbGFzc0xpc3QuYWRkKCdzZWxlY3RlZCcpO1xufTtcblxuXG5cbnByb3RvLl9zb25nQW5hbHl0aWNzID0gZnVuY3Rpb24oc29uZ19jb29yZCwgYWN0aW9uKXtcblx0aWYod2luZG93LmdhKSB7XG5cdFx0Z2EoJ3NlbmQnLCB7XG5cdFx0XHRoaXRUeXBlOiAnZXZlbnQnLFxuXHRcdFx0ZXZlbnRDYXRlZ29yeTogJ011c2ljIFBsYXllcicsXG5cdFx0XHRldmVudEFjdGlvbjogYWN0aW9uLFxuXHRcdFx0ZXZlbnRMYWJlbDogdGhpcy5wbGF5bGlzdHNbc29uZ19jb29yZFswXV0uc29uZ3Nbc29uZ19jb29yZFsxXV0udGl0bGUsXG5cdFx0XHRldmVudFZhbHVlOiBzb25nX2Nvb3JkWzBdXG5cdFx0fSk7XG5cdH1cbn07XG5cblxuXG5wcm90by5fc29uZ0J0bkNsaWNrID0gZnVuY3Rpb24oYnRuLCBwYXJlbnQpIHtcblx0dmFyIGlkeCA9IGJ0bi5nZXRBdHRyaWJ1dGUoJ2RhdGEtc29uZycpO1xuXHR2YXIgcHJvZ3Jlc3NfYmFyID0gYnRuLnF1ZXJ5U2VsZWN0b3IoJy5wcm9ncmVzc19iYXInKTtcblx0dmFyIHBsYXlsaXN0ID0gcGFyZW50LnBsYXlsaXN0c1twYXJlbnQuY3VyX2xpc3RdO1xuXHR2YXIgc29uZyA9IHBsYXlsaXN0LnNvbmdzW2lkeF07XG5cdFxuXHRpZihzb25nLmF1ZGlvID09PSB1bmRlZmluZWQpe1xuXHRcdHZhciBwYXRoID0gdGhpcy5hdWRpb19mb2xkZXIgKycvJysgcGxheWxpc3QuZm9sZGVyICsnLycrIHNvbmcuZmlsZW5hbWU7XG5cdFx0c29uZy5hdWRpbyA9IG5ldyBTb25nKHBhdGgpO1xuXHR9XG5cdFxuXHRpZihidG4uY2xhc3NMaXN0LmNvbnRhaW5zKCdwYXVzZWQnKSl7IC8vIHVucGF1c2Ugc29uZ1xuXHRcdFxuXHRcdHNvbmcuYXVkaW8ucGxheSgpO1xuXHRcdGJ0bi5jbGFzc0xpc3QucmVtb3ZlKCdwYXVzZWQnKTtcblx0XHR0aGlzLl91cGRhdGVQbGF5aGVhZChwcm9ncmVzc19iYXIsIHNvbmcuYXVkaW8pO1xuXHRcdFxuXHR9IGVsc2Uge1xuXHRcdGlmKGJ0bi5jbGFzc0xpc3QuY29udGFpbnMoJ3BsYXlpbmcnKSl7IC8vIHBhdXNlIHNvbmdcblx0XHRcdFxuXHRcdFx0c29uZy5hdWRpby5wYXVzZSgpO1xuXHRcdFx0YnRuLmNsYXNzTGlzdC5hZGQoJ3BhdXNlZCcpO1xuXHRcdFx0Y2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5hbmltYXRvcik7XG5cdFx0XHRcblx0XHR9IGVsc2UgeyAvLyBwbGF5IG5ldyBzb25nXG5cdFx0XHRcblx0XHRcdGlmKHBhcmVudC5jdXJfc29uZy5sZW5ndGg+MSl7XG5cdFx0XHRcdHBhcmVudC5wbGF5bGlzdHNbdGhpcy5jdXJfc29uZ1swXV0uc29uZ3NbdGhpcy5jdXJfc29uZ1sxXV0uYXVkaW8uc3RvcCgpO1xuXHRcdFx0XHRjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLmFuaW1hdG9yKTtcblx0XHRcdH1cblx0XHRcdFxuXHRcdFx0cGFyZW50Ll9jbGVhckNsYXNzZXMoJ1tkYXRhLXNvbmddJywgWydwbGF5aW5nJywgJ3BhdXNlZCddKTtcblx0XHRcdFxuXHRcdFx0cGFyZW50LmN1cl9zb25nID0gW3BhcmVudC5jdXJfbGlzdCwgaWR4XTtcblx0XHRcdFxuXHRcdFx0c29uZy5hdWRpby5wbGF5KCk7XG5cdFx0XHRcblx0XHRcdHRoaXMuX3NvbmdBbmFseXRpY3MocGFyZW50LmN1cl9zb25nLCAncGxheScpO1xuXHRcdFx0XG5cdFx0XHRidG4uY2xhc3NMaXN0LmFkZCgncGxheWluZycpO1xuXHRcdFx0dGhpcy5fdXBkYXRlUGxheWhlYWQocHJvZ3Jlc3NfYmFyLCBzb25nLmF1ZGlvKTtcblx0XHR9XG5cdH1cbn1cblxuXG5cbnByb3RvLl9zb25nRW5kZWQgPSBmdW5jdGlvbigpIHtcblx0dGhpcy5fc29uZ0FuYWx5dGljcyh0aGlzLmN1cl9zb25nLCAnY29tcGxldGUnKTtcblx0XG5cdHRoaXMuX2NsZWFyQ2xhc3NlcygnW2RhdGEtc29uZ10nLCBbJ3BsYXlpbmcnLCAncGF1c2VkJ10pO1xuXHRcblx0aWYgKHRoaXMuX2FkdmFuY2VQbGF5bGlzdCgpKSB7XG5cdFx0dGhpcy5fc29uZ0J0bkNsaWNrKHRoaXMuc29uZ3NfZGl2LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXBsYXlsaXN0PVwiJysgdGhpcy5jdXJfc29uZ1swXSArJ1wiXSBbZGF0YS1zb25nPVwiJysgdGhpcy5jdXJfc29uZ1sxXSArJ1wiXScpLCB0aGlzKTtcblx0fVxufTtcblxuXG5cbnByb3RvLl90ZXN0Q29uZGl0aW9ucyA9IGZ1bmN0aW9uKGxpc3QpIHtcblx0dmFyIHRlc3QgPSBmYWxzZTtcblx0XG5cdHdoaWxlICh0ZXN0PT1mYWxzZSkge1xuXHRcdGZvciAodmFyIGNvbmQgaW4gbGlzdCkge1xuXHRcdFx0aWYgKGxpc3RbY29uZF0pIHtcblx0XHRcdFx0dGVzdCA9IHRydWU7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGJyZWFrO1xuXHR9XG5cdFxuXHRyZXR1cm4gdGVzdDtcbn07XG5cblxuXG5wcm90by5fdXBkYXRlUGxheWhlYWQgPSBmdW5jdGlvbihlbCwgc29uZykge1xuXHRpZihzb25nLmVuZGVkKCkpIHtcblx0XHRjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLmFuaW1hdG9yKTtcblx0XHR0aGlzLl9zb25nRW5kZWQoKTtcblx0fSBlbHNlIHtcblx0XHRlbC5zdHlsZS53aWR0aCA9IHNvbmcuZ2V0UGVyY2VudFBsYXllZCgpICsgJyUnO1xuXHRcdFxuXHRcdHRoaXMuYW5pbWF0b3IgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoZnVuY3Rpb24oKXtcblx0XHRcdHRoaXMuX3VwZGF0ZVBsYXloZWFkKGVsLCBzb25nKTtcblx0XHR9LmJpbmQodGhpcykpO1xuXHRcblx0fVxufTtcblxuXG5cbm1vZHVsZS5leHBvcnRzID0gUGxheWVyVUk7XG5cblxuXG5cbiIsIid1c2Ugc3RyaWN0JztcblxuZnVuY3Rpb24gU29uZyh1cmwpIHtcblx0dGhpcy5zb25nID0gbmV3IEF1ZGlvKHVybCk7XG59XG5cbnZhciBwcm90byA9IFNvbmcucHJvdG90eXBlO1xuXG5cblxuLy8g4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCiXG4vLyBQVUJMSUMgTUVUSE9EU1xuLy8g4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCi4oCiXG5cbnByb3RvLmVuZGVkID0gZnVuY3Rpb24oKXtcblx0cmV0dXJuIHRoaXMuc29uZy5lbmRlZDtcbn07XG5cblxuXG5wcm90by5nZXRQZXJjZW50UGxheWVkID0gZnVuY3Rpb24oKSB7XG5cdHJldHVybiB0aGlzLnNvbmcuY3VycmVudFRpbWUgLyB0aGlzLnNvbmcuZHVyYXRpb24gKiAxMDA7XG59O1xuXG5cblxucHJvdG8ucGF1c2UgPSBmdW5jdGlvbigpIHtcblx0dGhpcy5zb25nLnBhdXNlKCk7XG59O1xuXG5cblxucHJvdG8ucGxheSA9IGZ1bmN0aW9uKCkge1xuXHR0aGlzLnNvbmcucGxheSgpO1xufTtcblxuXG5cbnByb3RvLnN0b3AgPSBmdW5jdGlvbigpIHtcblx0dGhpcy5zb25nLnBhdXNlKCk7XG5cdHRoaXMuc29uZy5jdXJyZW50VGltZSA9IDA7XG59O1xuXG5cblxubW9kdWxlLmV4cG9ydHMgPSBTb25nO1x0IiwiJ3VzZSBzdHJpY3QnO1xuXG52YXIgUGxheWVyVUkgPSByZXF1aXJlKCcuL21vZHVsZXMvUGxheWVyVUknKTtcbnZhciBNdXNpY1BsYXllcjtcblxudmFyIG1haW4gPSB7XG5cdFxuXHRpbml0OiBmdW5jdGlvbigpe1xuXHRcdHRoaXMubG9hZF9wbGF5bGlzdHMoKTtcblx0XHRcblx0XHR0aGlzLmluaXRfYW5hbHl0aWNzKCk7XG5cdH0sXG5cdFxuXHRcblx0XG5cdGFqYXg6IGZ1bmN0aW9uKG9wdGlvbnMpe1xuXHRcdHZhciBhangsIHJlc3BvbnNlLCBwYXJhbXM9Jyc7XG5cdFxuXHRcdGlmKG9wdGlvbnMuZGF0YSE9PXVuZGVmaW5lZCl7XG5cdFx0XHR2YXIgY3Q9MDtcblx0XHRcdGZvcih2YXIgaWR4IGluIG9wdGlvbnMuZGF0YSl7XG5cdFx0XHRcdGN0Kys7XG5cdFx0XHRcdHZhciBjaGEgPSAoY3Q9PTEpID8gJz8nOiAnJic7XG5cdFx0XHRcdHBhcmFtcys9IGNoYStpZHgrJz0nK29wdGlvbnMuZGF0YVtpZHhdO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRcblx0XHRpZih3aW5kb3cuWE1MSHR0cFJlcXVlc3Qpe1xuXHRcdFx0YWp4ID0gbmV3IFhNTEh0dHBSZXF1ZXN0KCk7XG5cdFx0fWVsc2V7XG5cdFx0XHRhanggPSBuZXcgQWN0aXZlWE9iamVjdChcIk1pY3Jvc29mdC5YTUxIVFRQXCIpO1xuXHRcdH1cblx0XHRhangub25yZWFkeXN0YXRlY2hhbmdlID0gZnVuY3Rpb24oKSB7XG5cdFx0XHRpZihhangucmVhZHlTdGF0ZT09NCAmJiBhanguc3RhdHVzPT0yMDApe1xuXHRcdFx0XHRvcHRpb25zLmRvbmUoYWp4LnJlc3BvbnNlVGV4dCk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdFxuXHRcdGFqeC5vcGVuKG9wdGlvbnMudHlwZSwgb3B0aW9ucy51cmwrcGFyYW1zLCB0cnVlKTtcblx0XHRhanguc2VuZCgpO1xuXHR9LFxuXG5cblxuXHRhbmFseXRpY3NFdmVudDogZnVuY3Rpb24ob3B0aW9ucyl7XG5cdFx0b3B0aW9ucy5oaXRUeXBlID0gJ2V2ZW50Jztcblx0XHRcblx0XHRpZih3aW5kb3cuZ2EpIHsgXG5cdFx0XHRnYSgnc2VuZCcsIG9wdGlvbnMpO1xuXHRcdH1cblx0fSxcblxuXG5cblx0Zm9yX2VhY2g6IGZ1bmN0aW9uKGxpc3QsIGNhbGxiYWNrKSB7XG5cdFx0Zm9yKHZhciB4PTAsIGw9bGlzdC5sZW5ndGg7IHg8bDsgeCsrKXtcblx0XHRcdGNhbGxiYWNrKGxpc3RbeF0sIHgpO1xuXHRcdH1cblx0fSxcblxuXG5cblx0aW5pdF9hbmFseXRpY3M6IGZ1bmN0aW9uKCl7XG5cdFx0KGZ1bmN0aW9uKGkscyxvLGcscixhLG0pe2lbJ0dvb2dsZUFuYWx5dGljc09iamVjdCddPXI7aVtyXT1pW3JdfHxmdW5jdGlvbigpe1xuXHRcdChpW3JdLnE9aVtyXS5xfHxbXSkucHVzaChhcmd1bWVudHMpfSxpW3JdLmw9MSpuZXcgRGF0ZSgpO2E9cy5jcmVhdGVFbGVtZW50KG8pLFxuXHRcdG09cy5nZXRFbGVtZW50c0J5VGFnTmFtZShvKVswXTthLmFzeW5jPTE7YS5zcmM9ZzttLnBhcmVudE5vZGUuaW5zZXJ0QmVmb3JlKGEsbSlcblx0XHR9KSh3aW5kb3csZG9jdW1lbnQsJ3NjcmlwdCcsJ2h0dHBzOi8vd3d3Lmdvb2dsZS1hbmFseXRpY3MuY29tL2FuYWx5dGljcy5qcycsJ2dhJyk7XG5cdFx0XG5cdFx0Z2EoJ2NyZWF0ZScsICdVQS04MjA5NzU0My0xJywgJ2F1dG8nKTtcblx0XHRnYSgnc2VuZCcsICdwYWdldmlldycpO1xuXHR9LFxuXG5cblxuXHRsb2FkX3BsYXlsaXN0czogZnVuY3Rpb24oKSB7XG5cdFx0dGhpcy5hamF4KHtcblx0XHRcdHVybDogJy9hdWRpby9saWJyYXJ5Lmpzb24nLFxuXHRcdFx0dHlwZTogJ0dFVCcsXG5cdFx0XHRkb25lOiBmdW5jdGlvbihkYXRhKXtcblx0XHRcdFx0dmFyIGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2F1ZGlvX3BsYXllcicpO1xuXHRcdFx0XHRcblx0XHRcdFx0TXVzaWNQbGF5ZXIgPSBuZXcgUGxheWVyVUkoZWwsIHtzaG93X2FsbDogdHJ1ZSwgZG93bmxvYWQ6IHRydWV9LCBKU09OLnBhcnNlKGRhdGEpKTtcblx0XHRcdFx0TXVzaWNQbGF5ZXIucG9wdWxhdGVMaXN0cygpO1xuXHRcdFx0fVxuXHRcdH0pO1xuXHR9XG59O1xuXG5tYWluLmluaXQoKTsiXX0=
