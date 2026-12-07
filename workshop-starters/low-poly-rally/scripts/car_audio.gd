extends Node3D
class_name CarAudio
## car_audio.gd - procedural audio for the rally car.
##
## WHY GENERATE SOUNDS IN CODE?
## ----------------------------
## The project deliberately ships with no external art or audio files, so this
## script builds small looping waveforms in _ready(). That keeps the starter
## template self-contained and shows how AudioStreamWAV works.
##
## The car.gd script creates one of these nodes automatically. It reads the
## car's speed, gear, surface grip, throttle, health and wreck state, then
## smoothly changes the volume and pitch of each player.
##
## SOUND LAYERS
##   engine  - a low harmonic drone that rises with speed and load
##   surface - gravel/tarmac noise, louder and rougher off the road
##   wind    - quiet rushing noise at high speed
##   impact  - a one-shot crunch fired by the car's damaged signal
##   fire    - a crackle loop that only plays after the car is wrecked

const SAMPLE_RATE := 22050

## Optional profile. CarProfile.audio_profile is copied here by car.gd.
@export var profile: AudioProfile

var _car: RallyCar
var _engine: AudioStreamPlayer3D
var _surface: AudioStreamPlayer3D
var _wind: AudioStreamPlayer3D
var _impact: AudioStreamPlayer3D
var _fire: AudioStreamPlayer3D

func _ready() -> void:
	_car = get_parent() as RallyCar
	if _car == null:
		return

	# Asset hooks win: if a profile supplies a stream, use it instead of the
	# generated waveform. Otherwise the game stays fully asset-free.
	_engine = _make_player(_asset_or(profile.engine_loop if profile != null else null, _make_engine_loop()))
	_surface = _make_player(_asset_or(profile.surface_loop if profile != null else null, _make_surface_loop()))
	_wind = _make_player(_asset_or(profile.wind_loop if profile != null else null, _make_wind_loop()))
	_fire = _make_player(_asset_or(profile.fire_loop if profile != null else null, _make_fire_loop()))
	_impact = _make_player(_asset_or(profile.impact_sound if profile != null else null, _make_impact()))

	_engine.play()
	_surface.play()
	_wind.play()
	_fire.play()
	_add_volume(_engine, 0.1)
	_add_volume(_surface, 0.0)

	if _car.has_signal("damaged"):
		_car.damaged.connect(_on_damaged)

func _process(delta: float) -> void:
	if _car == null:
		return

	var speed_kmh := _car.get_speed_kmh()
	var speed := clampf(speed_kmh / 150.0, 0.0, 1.0)
	var wrecked := _car.is_wrecked()
	var throttle := _car.throttle_input
	var moving := speed_kmh > 1.0
	var engine_gain := profile.engine_gain if profile != null else 1.0
	var surface_gain := profile.surface_gain if profile != null else 1.0
	var wind_gain := profile.wind_gain if profile != null else 1.0
	var fire_gain := profile.fire_gain if profile != null else 1.0

	# The engine note climbs with speed and drops a little in high gears.
	var min_pitch := profile.min_engine_pitch if profile != null else 0.65
	var max_pitch := profile.max_engine_pitch if profile != null else 1.8
	var gear_offset := 0.08 if _car.gear >= 3 else 0.0
	var target_pitch := lerpf(min_pitch, max_pitch, speed) - gear_offset
	if _car.is_misfiring():
		target_pitch *= 0.96
	_engine.pitch_scale = lerpf(_engine.pitch_scale, target_pitch, 1.0 - exp(-8.0 * delta))

	var engine_load := 0.12 + throttle * 0.55
	if moving:
		engine_load += speed * 0.25
	if wrecked:
		engine_load = 0.0
	elif _car.frozen:
		engine_load = 0.08
	_set_volume(_engine, engine_load * engine_gain, delta, 7.0)

	# Road noise follows the surface. Lower grip means a rougher, louder hiss.
	var on_ground: bool = _car.ground_ray != null and _car.ground_ray.is_colliding()
	var grip := _car.surface_grip
	var roughness := 0.15
	if grip < 0.6:
		roughness = 0.55
	elif grip < 0.8:
		roughness = 0.42
	elif grip < 0.9:
		roughness = 0.28

	var surface_volume := 0.0
	if on_ground and not wrecked and moving:
		surface_volume = roughness * clampf(speed * 1.8, 0.0, 1.0)
	_set_volume(_surface, surface_volume * surface_gain, delta, 10.0)
	_surface.pitch_scale = lerpf(_surface.pitch_scale, 0.85 + speed * 0.55, 1.0 - exp(-6.0 * delta))

	# Wind is subtle until the car is really moving.
	_set_volume(_wind, (speed * speed * 0.22 if not wrecked else 0.0) * wind_gain, delta, 5.0)

	# Fire crackle after the wreck.
	_set_volume(_fire, (0.55 if wrecked else 0.0) * fire_gain, delta, 4.0)

func _on_damaged(amount: float, _health: float) -> void:
	if _impact == null or _impact.playing:
		return
	var gain := profile.impact_gain if profile != null else 1.0
	_impact.pitch_scale = randf_range(0.85, 1.15)
	_set_volume(_impact, clampf(amount / 30.0, 0.2, 1.0) * gain, 1.0, 40.0)
	_impact.play()

func _make_player(stream: AudioStream) -> AudioStreamPlayer3D:
	var player := AudioStreamPlayer3D.new()
	player.stream = stream
	player.volume_db = -80.0
	player.unit_size = 8.0
	player.max_distance = 160.0
	add_child(player)
	return player

## Smoothly move a player to a linear volume. -80 dB is effectively silent.
func _set_volume(player: AudioStreamPlayer3D, linear: float, delta: float, smoothing: float) -> void:
	if player == null:
		return
	var db := -80.0
	if linear > 0.001:
		db = linear_to_db(clampf(linear, 0.001, 1.5))
	player.volume_db = lerpf(player.volume_db, db, 1.0 - exp(-smoothing * delta))

func _add_volume(player: AudioStreamPlayer3D, linear: float) -> void:
	if player == null:
		return
	player.volume_db = -80.0 if linear <= 0.001 else linear_to_db(linear)

func _asset_or(asset: AudioStream, generated: AudioStream) -> AudioStream:
	return asset if asset != null else generated

func _sample_rate() -> int:
	return profile.sample_rate if profile != null else SAMPLE_RATE

## ---------------------------------------------------------------
## Waveform generation
## ---------------------------------------------------------------

func _make_engine_loop() -> AudioStreamWAV:
	var rate := _sample_rate()
	var count := rate
	var samples := PackedFloat32Array()
	samples.resize(count)
	var base := profile.engine_base_hz if profile != null else 55.0
	var harmonics: Array[float] = [0.55, 0.28, 0.12]
	if profile != null and not profile.engine_harmonics.is_empty():
		harmonics = profile.engine_harmonics
	for i in count:
		var t := float(i) / float(rate)
		var v := 0.0
		for h in harmonics.size():
			v += harmonics[h] * sin(TAU * base * float(h + 1) * t)
		samples[i] = v * 0.55
	return _make_wav(samples, true)

func _make_surface_loop() -> AudioStreamWAV:
	var count := _sample_rate()
	var samples := PackedFloat32Array()
	samples.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 424242
	var low := 0.0
	for i in count:
		var white := rng.randf_range(-1.0, 1.0)
		low += 0.14 * (white - low)
		samples[i] = low * 0.9
	return _make_wav(samples, true)

func _make_wind_loop() -> AudioStreamWAV:
	var count := _sample_rate()
	var samples := PackedFloat32Array()
	samples.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 90210
	var low := 0.0
	for i in count:
		var white := rng.randf_range(-1.0, 1.0)
		low += 0.05 * (white - low)
		samples[i] = low * 0.7
	return _make_wav(samples, true)

func _make_impact() -> AudioStreamWAV:
	var rate := _sample_rate()
	var count := int(rate * 0.45)
	var samples := PackedFloat32Array()
	samples.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 777
	for i in count:
		var t := float(i) / float(rate)
		var env := exp(-t * 16.0)
		var thud := sin(TAU * 68.0 * t) * 0.7
		var crunch := rng.randf_range(-1.0, 1.0) * 0.75
		samples[i] = (thud + crunch) * env
	return _make_wav(samples, false)

func _make_fire_loop() -> AudioStreamWAV:
	var count := int(_sample_rate() * 1.2)
	var samples := PackedFloat32Array()
	samples.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 1234
	var low := 0.0
	for i in count:
		var white := rng.randf_range(-1.0, 1.0)
		low += 0.08 * (white - low)
		var v := low * 0.5
		if rng.randf() < 0.0025:
			v += rng.randf_range(0.3, 0.9)
		samples[i] = v
	return _make_wav(samples, true)

func _make_wav(samples: PackedFloat32Array, loop: bool) -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = _sample_rate()
	stream.stereo = false

	var data := PackedByteArray()
	data.resize(samples.size() * 2)
	for i in samples.size():
		data.encode_s16(i * 2, int(clampf(samples[i], -1.0, 1.0) * 32767.0))
	stream.data = data

	if loop:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_begin = 0
		stream.loop_end = samples.size()
	return stream
