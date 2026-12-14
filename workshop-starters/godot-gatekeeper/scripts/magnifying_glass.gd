extends RefCounted
# magnifying_glass.gd - the spot checker. Press F at the gate to look for green
# spots. The world calls MagnifyingGlass.has_spots(stats).


static func has_spots(stats: Dictionary) -> bool:
    return bool(stats.get("has_spots", false))


static func label(stats: Dictionary) -> String:
    return "YES" if has_spots(stats) else "NO"
