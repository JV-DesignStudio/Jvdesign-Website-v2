extends Node
# game_manager.gd - the shared brain of the checkpoint.
# Registered as an Autoload called "GameManager" in Project Settings.
# It owns the shared state (health, credits, day, rules) so every scene can read it.

signal health_changed(value: int)
signal credits_changed(value: int)
signal day_changed(day: int)
signal rule_changed(rule: Dictionary)
signal visitor_changed(remaining: int)
signal state_changed(state: String)

const MAX_DAY := 10
const MAX_HEALTH := 100
const HEALTH_PER_MISTAKE := 20
const FIRST_RENT := 10
const RENT_STEP := 5
const RuleGen = preload("res://scripts/rule_generator.gd")

var game_state: String = "menu"   # menu, playing, day_end, won, lost
var day: int = 1
var base_health: int = MAX_HEALTH
var credits: int = 0
var rent: int = FIRST_RENT
var visitors_today: int = 0
var visitors_remaining: int = 0
var rule: Dictionary = {}


func new_game() -> void:
    day = 1
    base_health = MAX_HEALTH
    credits = 0
    rent = FIRST_RENT
    begin_day()
    health_changed.emit(base_health)
    credits_changed.emit(credits)


func begin_day() -> void:
    rule = RuleGen.make_rule(day)
    visitors_today = 4 + day * 2
    visitors_remaining = visitors_today
    game_state = "playing"
    day_changed.emit(day)
    rule_changed.emit(rule)
    visitor_changed.emit(visitors_remaining)
    health_changed.emit(base_health)
    credits_changed.emit(credits)
    state_changed.emit(game_state)


# Clients mirror the host's economy. This sets the shared numbers and refreshes
# the HUD without running any of the authority-only decision logic.
func apply_network_state(day_value: int, health: int, credits_value: int, remaining: int, rule_text: String) -> void:
    day = day_value
    base_health = health
    credits = credits_value
    visitors_remaining = remaining
    if rule.size() == 0:
        rule = {"text": rule_text}
    elif rule_text != "":
        rule["text"] = rule_text
    day_changed.emit(day)
    health_changed.emit(base_health)
    credits_changed.emit(credits)
    visitor_changed.emit(visitors_remaining)
    rule_changed.emit(rule)


# Is this visitor allowed in under the current day's rule?
func is_safe(stats: Dictionary, current_rule: Dictionary) -> bool:
    var temp := float(stats.get("temperature", 98.0))
    var spots := bool(stats.get("has_spots", false))
    var district := int(stats.get("district", 1))
    var permit := bool(stats.get("has_permit", true))

    if temp > float(current_rule.get("max_temp", 100.0)):
        return false
    if bool(current_rule.get("deny_spots", false)) and spots:
        return false
    var allowed: Array = current_rule.get("allowed_districts", [])
    if allowed.size() > 0 and not (district in allowed):
        return false
    if bool(current_rule.get("require_permit", false)) and not permit:
        return false
    return true


# Call when the player makes a call. admitted = true is the green lever.
func resolve_decision(is_safe: bool, admitted: bool) -> Dictionary:
    var correct: bool = is_safe == admitted
    var result := {"correct": correct, "credits": 0, "health": base_health}
    if correct:
        var gain := reward_for(day)
        credits += gain
        result["credits"] = gain
        credits_changed.emit(credits)
    else:
        base_health = max(0, base_health - HEALTH_PER_MISTAKE)
        result["health"] = base_health
        health_changed.emit(base_health)
        if base_health <= 0:
            lose()
    return result


func reward_for(day_value: int) -> int:
    return 5 + day_value


func consume_visitor() -> void:
    if visitors_remaining > 0:
        visitors_remaining -= 1
    visitor_changed.emit(visitors_remaining)


# Called when the queue is empty or the day clock runs out.
func day_complete() -> Dictionary:
    if game_state != "playing":
        return {}
    game_state = "day_end"
    var owed := rent
    var paid: int = min(credits, owed)
    credits -= paid
    var shortfall := owed - paid
    if shortfall > 0:
        base_health = max(0, base_health - shortfall)
        health_changed.emit(base_health)
    credits_changed.emit(credits)
    var summary := {
        "day": day,
        "rent": owed,
        "paid": paid,
        "shortfall": shortfall,
        "health": base_health,
        "credits": credits
    }
    state_changed.emit(game_state)
    if base_health <= 0:
        lose()
    return summary


func next_day() -> void:
    if game_state == "won" or game_state == "lost":
        return
    if day >= MAX_DAY:
        win()
        return
    day += 1
    rent = FIRST_RENT + (day - 1) * RENT_STEP
    begin_day()


func lose() -> void:
    if game_state == "lost":
        return
    game_state = "lost"
    state_changed.emit(game_state)


func win() -> void:
    game_state = "won"
    state_changed.emit(game_state)
