extends SceneTree
## Headless checks for meaningful weapon tiers, headshot rewards and gun feel.
## Run: godot --headless --fixed-fps 60 --path . -s tests/weapons_rarity.gd

var failures := 0
var checks := 0


func check(name: String, ok: bool, detail: String = "") -> void:
	checks += 1
	if ok:
		print("PASS %s %s" % [name, detail])
	else:
		failures += 1
		print("FAIL %s %s" % [name, detail])


func _initialize() -> void:
	var r0: Dictionary = Weapons.rarity(0)
	var r4: Dictionary = Weapons.rarity(4)
	check("all five tiers define meaningful perk fields", Weapons.RARITIES.size() == 5 and r0.has("perk") and r4.has("mag_mult") and r4.has("recoil_mult") and r4.has("spread_mult") and r4.has("reload_mult") and r4.has("head_mult"))
	var tier_ok := true
	var seen_perks := {}
	for i in Weapons.RARITIES.size():
		var r: Dictionary = Weapons.rarity(i)
		if float(r["mult"]) <= float(r0["mult"]) and i > 0:
			tier_ok = false
		if float(r["mag_mult"]) < float(r0["mag_mult"]) or float(r["head_mult"]) < float(r0["head_mult"]):
			tier_ok = false
		if float(r["recoil_mult"]) > float(r0["recoil_mult"]) or float(r["spread_mult"]) > float(r0["spread_mult"]) or float(r["reload_mult"]) > float(r0["reload_mult"]):
			tier_ok = false
		seen_perks[str(r["perk"])] = true
	check("higher tiers gain damage, magazine, headshot, accuracy, recoil and reload perks", tier_ok and seen_perks.size() == 5)
	check("tiered magazines grow with rarity and Extended Mag", Weapons.mag_size(12, 0) == 12 and Weapons.mag_size(12, 0, true) == 18 and Weapons.mag_size(12, 4) == 18 and Weapons.mag_size(12, 4, true) == 27, "%d/%d/%d/%d" % [Weapons.mag_size(12, 0), Weapons.mag_size(12, 0, true), Weapons.mag_size(12, 4), Weapons.mag_size(12, 4, true)])
	check("headshots are worth 2x at Common and up to 2.7x at Legendary", is_equal_approx(Weapons.headshot_multiplier(0), 2.0) and is_equal_approx(Weapons.headshot_multiplier(4), 2.7), "%.2f -> %.2f" % [Weapons.headshot_multiplier(0), Weapons.headshot_multiplier(4)])
	check("AI weapon score values higher tiers and upgrades", Weapons.power_score("dmr", 4) > Weapons.power_score("dmr", 2) and Weapons.power_score("dmr", 2) > Weapons.power_score("dmr", 0) and Weapons.power_score("ar", 0) > Weapons.power_score("pistol", 0), "%.1f -> %.1f" % [Weapons.power_score("dmr", 0), Weapons.power_score("dmr", 4)])
	check("tiers have distinct rarities and names", Weapons.display_name("ar", 3) == "Epic Ranger AR" and str(Weapons.rarity(0)["name"]) == "Common" and str(Weapons.rarity(4)["name"]) == "Legendary")
	print("RESULT %d/%d checks passed, %d failed" % [checks - failures, checks, failures])
	quit(0 if failures == 0 else 1)
