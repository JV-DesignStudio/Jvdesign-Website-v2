extends Node
## Sound autoload: plays the small WAV effects with a pool of players so
## overlapping shots never cut each other off, plus a looping storm ambience.

const SFX := {
	"rifle": preload("res://assets/audio/shoot_rifle.wav"),
	"smg": preload("res://assets/audio/shoot_smg.wav"),
	"shotgun": preload("res://assets/audio/shoot_shotgun.wav"),
	"sniper": preload("res://assets/audio/shoot_sniper.wav"),
	"pistol": preload("res://assets/audio/shoot_pistol.wav"),
	"reload": preload("res://assets/audio/reload.wav"),
	"hit": preload("res://assets/audio/hit.wav"),
	"pickup": preload("res://assets/audio/pickup.wav"),
	"click": preload("res://assets/audio/click.wav"),
	"storm": preload("res://assets/audio/storm_alert.wav"),
	"win": preload("res://assets/audio/win.wav"),
	"lose": preload("res://assets/audio/lose.wav"),
	"hurt": preload("res://assets/audio/hurt.wav"),
	"footstep": preload("res://assets/audio/footstep.wav"),
	"impact": preload("res://assets/audio/impact.wav"),
	"ricochet": preload("res://assets/audio/ricochet.wav"),
	"shield_break": preload("res://assets/audio/shield_break.wav"),
	"heartbeat": preload("res://assets/audio/heartbeat.wav"),
	"storm_ambience": preload("res://assets/audio/storm_ambience.wav"),
	"rain_loop": preload("res://assets/audio/rain_loop.wav"),
	"wind_loop": preload("res://assets/audio/wind_loop.wav"),
	"menu_loop": preload("res://assets/audio/menu_loop.wav"),
}

var _players: Array[AudioStreamPlayer] = []
var _menu_music: AudioStreamPlayer
var _ambience: AudioStreamPlayer
var _wind: AudioStreamPlayer
var _rain: AudioStreamPlayer
var _weather_wind: AudioStreamPlayer
var _next := 0
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_rng.randomize()
	for i in 14:
		var player := AudioStreamPlayer.new()
		player.bus = "Master"
		add_child(player)
		_players.append(player)
	_ambience = AudioStreamPlayer.new()
	var loop: AudioStreamWAV = SFX["storm_ambience"].duplicate()
	loop.loop_mode = AudioStreamWAV.LOOP_FORWARD
	loop.loop_begin = 0
	loop.loop_end = int(loop.get_length() * float(loop.mix_rate))
	_ambience.stream = loop
	_ambience.bus = "Master"
	_ambience.volume_db = -60.0
	add_child(_ambience)
	# Wind ambience (reuses storm at low volume + high pitch for open-world feel)
	_wind = AudioStreamPlayer.new()
	var wind_loop: AudioStreamWAV = SFX["storm_ambience"].duplicate()
	wind_loop.loop_mode = AudioStreamWAV.LOOP_FORWARD
	wind_loop.loop_begin = 0
	wind_loop.loop_end = int(wind_loop.get_length() * float(wind_loop.mix_rate))
	_wind.stream = wind_loop
	_wind.bus = "Master"
	_wind.volume_db = -24.0
	_wind.pitch_scale = 1.5
	add_child(_wind)
	_rain = AudioStreamPlayer.new()
	var rain_loop: AudioStreamWAV = SFX["rain_loop"].duplicate()
	rain_loop.loop_mode = AudioStreamWAV.LOOP_FORWARD
	rain_loop.loop_begin = 0
	rain_loop.loop_end = int(rain_loop.get_length() * float(rain_loop.mix_rate))
	_rain.stream = rain_loop
	_rain.bus = "Master"
	_rain.volume_db = -60.0
	add_child(_rain)
	_weather_wind = AudioStreamPlayer.new()
	var weather_wind_loop: AudioStreamWAV = SFX["wind_loop"].duplicate()
	weather_wind_loop.loop_mode = AudioStreamWAV.LOOP_FORWARD
	weather_wind_loop.loop_begin = 0
	weather_wind_loop.loop_end = int(weather_wind_loop.get_length() * float(weather_wind_loop.mix_rate))
	_weather_wind.stream = weather_wind_loop
	_weather_wind.bus = "Master"
	_weather_wind.volume_db = -60.0
	add_child(_weather_wind)
	_menu_music = AudioStreamPlayer.new()
	var menu_loop: AudioStreamWAV = SFX["menu_loop"].duplicate()
	menu_loop.loop_mode = AudioStreamWAV.LOOP_FORWARD
	menu_loop.loop_begin = 0
	menu_loop.loop_end = int(menu_loop.get_length() * float(menu_loop.mix_rate))
	_menu_music.stream = menu_loop
	_menu_music.bus = "Master"
	_menu_music.volume_db = -19.0
	add_child(_menu_music)


func start_menu_music() -> void:
	if _menu_music and not _menu_music.playing:
		_menu_music.play()


func stop_menu_music() -> void:
	if _menu_music and _menu_music.playing:
		_menu_music.stop()


func play(sound_name: String, volume_db := 0.0, pitch := 1.0) -> void:
	if not SFX.has(sound_name):
		return
	if _players.is_empty():
		return
	var player := _players[_next]
	_next = (_next + 1) % _players.size()
	player.stream = SFX[sound_name]
	player.volume_db = volume_db
	player.pitch_scale = pitch
	player.play()


func play_weapon(weapon_id: String, volume_db := 0.0) -> void:
	var key := "rifle"
	var pitch := 1.0
	match weapon_id:
		"smg":
			key = "smg"
			pitch = 1.07
		"shotgun":
			key = "shotgun"
			pitch = 0.95
		"sniper":
			key = "sniper"
			pitch = 0.9
		"pistol":
			key = "pistol"
			pitch = 1.03
		"ar":
			key = "rifle"
			pitch = 1.0
		"dmr":
			key = "sniper"
			pitch = 0.82
	play(key, volume_db, pitch * _rng.randf_range(0.97, 1.03))


func _set_weather_loop(player: AudioStreamPlayer, volume_db: float) -> void:
	if player == null:
		return
	if volume_db <= -58.0:
		if player.playing:
			player.stop()
		player.volume_db = -60.0
		return
	player.volume_db = volume_db
	if not player.playing:
		player.play()


func set_weather_ambience(weather_id: String, intensity: float = 1.0) -> void:
	var boost := (clampf(intensity, 0.0, 1.5) - 1.0) * 6.0
	match weather_id:
		"stormy":
			_set_weather_loop(_rain, -9.0 + boost)
			_set_weather_loop(_weather_wind, -15.0 + boost)
		"golden":
			_set_weather_loop(_rain, -60.0)
			_set_weather_loop(_weather_wind, -22.0 + boost)
		"misty":
			_set_weather_loop(_rain, -60.0)
			_set_weather_loop(_weather_wind, -25.0 + boost)
		_:
			_set_weather_loop(_rain, -60.0)
			_set_weather_loop(_weather_wind, -60.0)


func play_elimination() -> void:
	play("hit", -1.0, 1.4)
	play("pickup", -4.0, 0.7)


func play_reload_stage(progress: float) -> void:
	play("reload", -16.0 + progress * 6.0, 0.85 + progress * 0.35)


func start_wind_ambience() -> void:
	if _wind and not _wind.playing:
		_wind.play()


func stop_wind_ambience() -> void:
	if _wind and _wind.playing:
		_wind.stop()


func set_storm_ambience(active: bool, intensity: float = 0.5) -> void:
	if _ambience == null:
		return
	if active:
		if not _ambience.playing:
			_ambience.play()
		_ambience.volume_db = lerpf(-30.0, -7.0, clampf(intensity, 0.0, 1.0))
	elif _ambience.playing:
		_ambience.stop()
