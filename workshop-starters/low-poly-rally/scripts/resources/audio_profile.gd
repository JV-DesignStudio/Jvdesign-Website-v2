extends Resource
class_name AudioProfile
## audio_profile.gd - tunable car audio. Duplicate the .tres and swap it on a
## CarProfile to give a car its own engine note and mix.
##
## The optional AudioStream fields are asset hooks: drag in your own .ogg or
## .wav loops and the procedural generator is skipped for that layer.

@export_group("Generated waveform")
@export_range(8000, 48000, 500) var sample_rate := 22050
@export_range(20.0, 200.0, 1.0) var engine_base_hz := 55.0
## Gains for the first three engine harmonics (fundamental, 2x, 3x).
@export var engine_harmonics: Array[float] = [0.55, 0.28, 0.12]
@export_range(0.0, 4.0, 0.05) var engine_gain := 1.0
@export_range(0.0, 4.0, 0.05) var surface_gain := 1.0
@export_range(0.0, 4.0, 0.05) var wind_gain := 1.0
@export_range(0.0, 4.0, 0.05) var impact_gain := 1.0
@export_range(0.0, 4.0, 0.05) var fire_gain := 1.0
@export_range(0.0, 3.0, 0.05) var max_engine_pitch := 1.8
@export_range(0.0, 3.0, 0.05) var min_engine_pitch := 0.65

@export_group("Asset hooks (optional)")
@export var engine_loop: AudioStream
@export var surface_loop: AudioStream
@export var wind_loop: AudioStream
@export var impact_sound: AudioStream
@export var fire_loop: AudioStream
