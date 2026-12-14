extends RefCounted
# thermometer.gd - the temperature tool. Press E at the gate to read a visitor's
# temperature. The world calls Thermometer.read_temp(stats).


static func read_temp(stats: Dictionary) -> float:
    return float(stats.get("temperature", 98.0))


static func is_fever(stats: Dictionary, max_temp: float = 100.0) -> bool:
    return read_temp(stats) > max_temp


static func label(stats: Dictionary) -> String:
    return "%.1f F" % read_temp(stats)
