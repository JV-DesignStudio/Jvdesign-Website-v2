extends Node
## audio_manager.gd - procedural music beds and UI stings.
##
## Autoload named AudioManager. Like car_audio.gd, every sound is generated in
## code, so the game still ships with no external audio files.
##
## Two seamless loops are prepared: a calm menu bed and a driving race bed.
## The manager crossfades between them when a stage timer appears or disappears.

const SAMPLE_RATE := 16000
const LOOP_SECONDS := 4.0

const CHORDS_RACE := [
	[110.0, 130.81, 164.81], # A minor
	[87.31, 110.0, 130.81],  # F major
	[130.81, 164.81, 196.0], # C major
	[98.0, 123.47, 146.83],  # G major
]
const CHORDS_MENU := [
	[130.81, 164.81, 196.0], # C major
	[110.0, 130.81, 164.81], # A minor
	[87.31, 110.0, 130.81],  # F major
	[98.0, 123.47, 146.83],  # G major
]

var _menu_music: AudioStreamPlayer
var _race_music: AudioStreamPlayer
var _menu_level := 1.0
var _race_level := 0.0
var _sfx_players: Array[AudioStreamPlayer] = []
var _sfx_index := 0
var _beep_countdown: AudioStreamWAV
var _beep_go: AudioStreamWAV
var _sting_finish: AudioStreamWAV

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS

	_menu_music = AudioStreamPlayer.new()
	_menu_music.name = "MenuMusic"
	_menu_music.stream = _make_music(false)
	add_child(_menu_music)
	_menu_music.play()

	_race_music = AudioStreamPlayer.new()
	_race_music.name = "RaceMusic"
	_race_music.stream = _make_music(true)
	add_child(_race_music)
	_race_music.play()

	for i in 4:
		var player := AudioStreamPlayer.new()
		player.name = "SFX%d" % i
		add_child(player)
		_sfx_players.append(player)

	_beep_countdown = _make_tone([660.0], 0.12, 0.35)
	_beep_go = _make_tone([990.0], 0.30, 0.45)
	_sting_finish = _make_finish_sting()

	GameSettings.changed.connect(_update_music_volumes)
	_update_music_volumes()

func _process(delta: float) -> void:
	var in_stage := get_tree().get_first_node_in_group("stage_timer") != null
	var race_target := 1.0 if in_stage else 0.0
	_menu_level = move_toward(_menu_level, 1.0 - race_target, delta * 0.8)
	_race_level = move_toward(_race_level, race_target, delta * 0.8)
	_update_music_volumes()

func countdown_beep() -> void:
	_play(_beep_countdown)

func go_beep() -> void:
	_play(_beep_go)

func finish_sting() -> void:
	_play(_sting_finish)

func _update_music_volumes() -> void:
	if _menu_music == null or _race_music == null:
		return
	var master := clampf(GameSettings.music_volume, 0.0, 1.0)
	_menu_music.volume_db = _db_for(master * _menu_level)
	_race_music.volume_db = _db_for(master * _race_level)

func _db_for(level: float) -> float:
	if level <= 0.001:
		return -80.0
	return linear_to_db(level)

func _play(stream: AudioStreamWAV) -> void:
	if stream == null or _sfx_players.is_empty():
		return
	var player := _sfx_players[_sfx_index]
	_sfx_index = (_sfx_index + 1) % _sfx_players.size()
	player.stream = stream
	player.play()

func _make_music(race: bool) -> AudioStreamWAV:
	var chords: Array = CHORDS_RACE if race else CHORDS_MENU
	var beat_length := 0.5 if race else 1.0
	var arp_step := 0.25 if race else 0.5
	var pad_gain := 0.045 if race else 0.06
	var bass_gain := 0.16 if race else 0.07
	var arp_gain := 0.05 if race else 0.03

	var count := int(SAMPLE_RATE * LOOP_SECONDS)
	var data := PackedByteArray()
	data.resize(count * 2)

	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var chord: Array = chords[int(t) % chords.size()]

		var pad := 0.0
		for frequency in chord:
			pad += sin(TAU * _quantized(float(frequency)) * t)
		pad *= pad_gain * (0.82 + 0.18 * sin(TAU * 0.5 * t))

		var beat := fmod(t, beat_length)
		var bass := sin(TAU * _quantized(float(chord[0]) * 0.5) * t) * bass_gain * exp(-beat * 6.0)

		var arp_time := fmod(t, arp_step)
		var arp_note := int(t / arp_step) % chord.size()
		var arp := sin(TAU * _quantized(float(chord[arp_note]) * 2.0) * t) * arp_gain * exp(-arp_time * 9.0)

		var sample := clampf((pad + bass + arp) * 0.9, -1.0, 1.0)
		data.encode_s16(i * 2, int(sample * 32767.0))

	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = data
	stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
	stream.loop_begin = 0
	stream.loop_end = count
	return stream

func _make_tone(frequencies: Array, duration: float, volume: float) -> AudioStreamWAV:
	var count := int(SAMPLE_RATE * duration)
	var data := PackedByteArray()
	data.resize(count * 2)
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var envelope := exp(-t * 8.0)
		var sample := 0.0
		for frequency in frequencies:
			sample += sin(TAU * float(frequency) * t)
		sample = sample / maxf(float(frequencies.size()), 1.0) * volume * envelope
		data.encode_s16(i * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))

	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = data
	return stream

func _make_finish_sting() -> AudioStreamWAV:
	var notes: Array = [523.25, 659.25, 783.99, 1046.5]
	var note_length := 0.16
	var duration := note_length * notes.size() + 0.35
	var count := int(SAMPLE_RATE * duration)
	var data := PackedByteArray()
	data.resize(count * 2)

	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var index := mini(int(t / note_length), notes.size() - 1)
		var local := t - float(index) * note_length
		var sample := sin(TAU * float(notes[index]) * t) * exp(-local * 5.0) * 0.45
		if index == notes.size() - 1:
			sample += sin(TAU * 261.63 * t) * 0.12 * exp(-local * 2.0)
		data.encode_s16(i * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))

	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = data
	return stream

func _quantized(frequency: float) -> float:
	return round(frequency * LOOP_SECONDS) / LOOP_SECONDS
