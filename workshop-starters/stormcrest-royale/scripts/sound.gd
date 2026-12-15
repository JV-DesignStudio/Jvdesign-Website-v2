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
}

var _players: Array[AudioStreamPlayer] = []
var _ambience: AudioStreamPlayer
var _next := 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for i in 10:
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
	match weapon_id:
		"smg":
			key = "smg"
		"shotgun":
			key = "shotgun"
		"sniper":
			key = "sniper"
		"pistol":
			key = "pistol"
		"ar":
			key = "rifle"
	play(key, volume_db, randf_range(0.94, 1.06))


func set_storm_ambience(active: bool, intensity: float = 0.5) -> void:
	if _ambience == null:
		return
	if active:
		if not _ambience.playing:
			_ambience.play()
		_ambience.volume_db = lerpf(-30.0, -7.0, clampf(intensity, 0.0, 1.0))
	elif _ambience.playing:
		_ambience.stop()
