extends RefCounted
# rule_generator.gd - makes the rulebook harder every day.
# Used by game_manager.gd as RuleGen.make_rule(day).


static func make_rule(day: int) -> Dictionary:
    var rule := {
        "max_temp": 100.0,
        "deny_spots": false,
        "allowed_districts": [],
        "require_permit": false,
        "text": ""
    }
    if day >= 2:
        rule["deny_spots"] = true
    if day >= 3:
        rule["max_temp"] = 99.0
    if day >= 4:
        rule["require_permit"] = true
    if day >= 6:
        # One safe district changes every day, forcing players to read the board.
        var safe_district := ((day * 3) % 9) + 1
        rule["allowed_districts"] = [safe_district]
    rule["text"] = describe(rule)
    return rule


static func describe(rule: Dictionary) -> String:
    var parts: Array[String] = []
    parts.append("Deny anyone with a temperature over %d F." % int(round(float(rule["max_temp"]))))
    if bool(rule["deny_spots"]):
        parts.append("Deny anyone with green spots.")
    if bool(rule["require_permit"]):
        parts.append("A permit is required.")
    var allowed: Array = rule.get("allowed_districts", [])
    if allowed.size() > 0:
        parts.append("Only District %d may pass." % int(allowed[0]))
    return " ".join(parts)
