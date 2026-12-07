@tool
extends "res://scripts/track_builder.gd"
## track_builder_3.gd - the forest switchback stage.
##
## TrackBuilder already knows how to build a road, shoulders, gates, ramps and
## scenery from a Curve3D. This subclass only replaces the default route shape.
## That is a nice example of inheritance: change one function and the whole
## stage changes.
##
## The route zig-zags with four connected legs and three U-turns. Each leg is
## about 280 m long and the hills rise and fall between the turns. The legs are
## 45 m apart and the road plus shoulders is 30 m wide, so the track never
## overlaps itself.
##
## Remember: the route is also stored in rally_stage_3.tscn. Open that scene,
## select TrackPath and drag its points to edit the map. This function is only
## the fallback used when the Path3D is empty.

func _make_curve() -> Curve3D:
	var c := Curve3D.new()
	var points := [
		Vector3(0, 0, 52),
		Vector3(0, 0, -78),
		Vector3(0, 2, -195),
		Vector3(0, 4, -286),
		Vector3(0, 5, -325),
		Vector3(0.9971, 5, -332.57),
		Vector3(3.9182, 5, -339.625),
		Vector3(8.567, 4, -345.683),
		Vector3(14.625, 4, -350.332),
		Vector3(21.6801, 4, -353.253),
		Vector3(29.25, 4, -354.25),
		Vector3(36.8199, 4, -353.253),
		Vector3(43.875, 4, -350.332),
		Vector3(49.933, 4, -345.683),
		Vector3(54.5818, 3, -339.625),
		Vector3(57.5029, 3, -332.57),
		Vector3(58.5, 2, -325),
		Vector3(58.5, 0, -286),
		Vector3(58.5, 0, -156),
		Vector3(58.5, 2, -26),
		Vector3(58.5, 4, 52),
		Vector3(58.5, 5, 78),
		Vector3(59.4971, 5, 85.5699),
		Vector3(62.4182, 5, 92.625),
		Vector3(67.067, 4, 98.683),
		Vector3(73.125, 4, 103.332),
		Vector3(80.1801, 4, 106.253),
		Vector3(87.75, 4, 107.25),
		Vector3(95.3199, 4, 106.253),
		Vector3(102.375, 4, 103.332),
		Vector3(108.433, 4, 98.683),
		Vector3(113.082, 3, 92.625),
		Vector3(116.003, 3, 85.5699),
		Vector3(117, 2, 78),
		Vector3(117, 0, 39),
		Vector3(117, 0, -78),
		Vector3(117, 2, -195),
		Vector3(117, 4, -286),
		Vector3(117, 5, -325),
		Vector3(117.997, 5, -332.57),
		Vector3(120.918, 5, -339.625),
		Vector3(125.567, 4, -345.683),
		Vector3(131.625, 4, -350.332),
		Vector3(138.68, 4, -353.253),
		Vector3(146.25, 4, -354.25),
		Vector3(153.82, 4, -353.253),
		Vector3(160.875, 4, -350.332),
		Vector3(166.933, 4, -345.683),
		Vector3(171.582, 3, -339.625),
		Vector3(174.503, 3, -332.57),
		Vector3(175.5, 2, -325),
		Vector3(175.5, 0, -286),
		Vector3(175.5, 0, -156),
		Vector3(175.5, 2, -26),
		Vector3(175.5, 4, 52),
		Vector3(175.5, 4, 78),
	]
	_add_smooth_points(c, points)
	return c
