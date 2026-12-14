-- Shared tunables for the Smoothie Squad Roblox game.
local Config = {}

Config.GAME_NAME = "Smoothie Squad"
Config.SHIFT_TIME = 150
Config.PREP_TIME = 25
Config.RESULTS_TIME = 14
Config.MAX_QUEUE = 5
Config.MAX_MIX = 6
Config.SPAWN_INTERVAL = 9
Config.BLEND_COOLDOWN = 0.8
Config.LUCKY_PAD_COST = 150
Config.SAVE_INTERVAL = 120
Config.GLOBAL_LEADERBOARD = "SmoothieSquadCash_v1"
Config.COOP_BONUS = 3
Config.COOP_RANGE = 20
Config.SFX_VOLUME = 0.55

Config.CUSTOMER_PATIENCE = 45
Config.VIP_CHANCE = 0.15
Config.VIP_MULTIPLIER = 1.75
Config.SPEED_TIP_MAX = 8
Config.REPUTATION_START = 100
Config.REPUTATION_LOSS = 6
Config.VIP_REP_BONUS = 0.10
Config.REP_TIP_BONUS = 0.35
Config.REP_SPAWN_BONUS = 0.20
Config.LEVEL_SPAWN_SCALE = 0.4
Config.STAR_PERFECTS = { 3, 6, 10 }

Config.SHIFT_GOAL_BASE = 4
Config.SHIFT_GOAL_BONUS = 100
Config.DAILY_BONUS = 60
Config.DAILY_BONUS_MAX = 360
Config.MAX_STREAK = 7
Config.RUSH_DELAY = 55
Config.RUSH_TIME = 20
Config.RUSH_BONUS = 0.25
Config.RUSH_SPAWN = 3
Config.JOB_OF_SHIFT_MULTIPLIER = 2

Config.SOUNDS = {
	ui = "rbxasset://sounds/electronicpingshort.wav",
	blend = "rbxasset://sounds/impact_water.mp3",
	cash = "rbxasset://sounds/electronicpingshort.wav",
	wrong = "rbxasset://sounds/uuhhh.mp3",
	arrive = "rbxasset://sounds/action_get_up.mp3",
	step = "rbxasset://sounds/action_footsteps_plastic.mp3",
}

Config.MUSIC_ID = ""
Config.MUSIC_VOLUME = 0.18

Config.LEVEL_XP = { 0, 80, 200, 400, 700, 1100, 1600, 2200, 3000 }
Config.LEVEL_CASH_BONUS = 50
Config.LEVEL_TITLES = {
	"Smoothie Newbie",
	"Fruit Fetcher",
	"Blend Apprentice",
	"Counter Star",
	"Smoothie Pro",
	"Shop Manager",
	"Flavour Wizard",
	"Smoothie Legend",
	"Shop Royalty",
}

Config.INGREDIENTS = {
	"Strawberry", "Banana", "Mango", "Blueberry", "Coconut", "Pineapple",
	"Orange", "Kiwi", "Milk", "Lime", "Peach", "Raspberry",
}

Config.INGREDIENT_COLORS = {
	Strawberry = Color3.fromRGB(232, 72, 85),
	Banana = Color3.fromRGB(247, 214, 96),
	Mango = Color3.fromRGB(247, 168, 52),
	Blueberry = Color3.fromRGB(88, 106, 208),
	Coconut = Color3.fromRGB(240, 230, 210),
	Pineapple = Color3.fromRGB(245, 205, 70),
	Orange = Color3.fromRGB(245, 140, 42),
	Kiwi = Color3.fromRGB(126, 196, 92),
	Milk = Color3.fromRGB(248, 245, 238),
	Lime = Color3.fromRGB(146, 212, 84),
	Peach = Color3.fromRGB(250, 160, 128),
	Raspberry = Color3.fromRGB(206, 66, 122),
}

Config.UPGRADES = {
	{
		id = "speed",
		name = "Turbo Blender",
		blurb = "Blend 18% faster each level.",
		max = 3,
		costs = { 120, 280, 520 },
		icon = ">>",
	},
	{
		id = "tip",
		name = "Tip Jar",
		blurb = "+8% tips on every smoothie.",
		max = 4,
		costs = { 150, 320, 600, 1000 },
		icon = "$",
	},
	{
		id = "queue",
		name = "Extra Seats",
		blurb = "One more customer can wait.",
		max = 2,
		costs = { 240, 560 },
		icon = "+",
	},
	{
		id = "spawn",
		name = "Busy Sign",
		blurb = "Customers arrive 2s sooner.",
		max = 2,
		costs = { 200, 450 },
		icon = "!",
	},
	{
		id = "lucky",
		name = "Lucky Charm",
		blurb = "+6% chance to double a smoothie.",
		max = 2,
		costs = { 300, 700 },
		icon = "*",
	},
	{
		id = "auto",
		name = "Helper Sprite",
		blurb = "Starts each order with one right fruit.",
		max = 1,
		costs = { 500 },
		icon = "~",
	},
}

Config.UPGRADE_BY_ID = {}
for _, upgrade in ipairs(Config.UPGRADES) do
	Config.UPGRADE_BY_ID[upgrade.id] = upgrade
end

Config.COSMETIC_CATEGORIES = { "Aura", "Trail", "Hat" }

Config.COSMETICS = {
	{ id = "aura_none", category = "Aura", name = "No Aura", cost = 0 },
	{ id = "aura_mint", category = "Aura", name = "Mint Sparkle", cost = 200, color = Color3.fromRGB(116, 231, 200) },
	{ id = "aura_sun", category = "Aura", name = "Sunbeam", cost = 320, color = Color3.fromRGB(255, 201, 84) },
	{ id = "aura_berry", category = "Aura", name = "Berry Burst", cost = 440, color = Color3.fromRGB(232, 96, 166) },
	{ id = "trail_none", category = "Trail", name = "No Trail", cost = 0 },
	{ id = "trail_candy", category = "Trail", name = "Candy Trail", cost = 250, color = Color3.fromRGB(255, 128, 196) },
	{ id = "trail_ocean", category = "Trail", name = "Ocean Trail", cost = 340, color = Color3.fromRGB(86, 184, 255) },
	{ id = "hat_none", category = "Hat", name = "No Hat", cost = 0 },
	{ id = "hat_chef", category = "Hat", name = "Chef Hat", cost = 180, color = Color3.fromRGB(250, 248, 242) },
	{ id = "hat_strawberry", category = "Hat", name = "Strawberry Cap", cost = 260, color = Color3.fromRGB(224, 66, 78) },
	{ id = "hat_crown", category = "Hat", name = "Fruit Crown", cost = 380, color = Color3.fromRGB(255, 201, 84) },
}

Config.COSMETIC_BY_ID = {}
Config.COSMETICS_BY_CATEGORY = {}
for _, category in ipairs(Config.COSMETIC_CATEGORIES) do
	Config.COSMETICS_BY_CATEGORY[category] = {}
end
for _, cosmetic in ipairs(Config.COSMETICS) do
	Config.COSMETIC_BY_ID[cosmetic.id] = cosmetic
	table.insert(Config.COSMETICS_BY_CATEGORY[cosmetic.category], cosmetic)
end

Config.DEFAULT_OWNED = {
	aura_none = true,
	trail_none = true,
	hat_none = true,
}

Config.DEFAULT_EQUIPPED = {
	Aura = "aura_none",
	Trail = "trail_none",
	Hat = "hat_none",
}

Config.JOBS = {
	{ part = "JobCashier", job = "Cashier", blurb = "+$3 every order you take", pay = 3 },
	{ part = "JobBlender", job = "Blender", blurb = "+$3 every blend", pay = 3 },
	{ part = "JobFetcher", job = "Fruit Fetcher", blurb = "$8 a restock, $3 for everyone else", pay = 8 },
	{ part = "JobCleaner", job = "Cleaner", blurb = "$8 a spill, $3 for everyone else", pay = 8 },
}

Config.JOB_HELP = "Pick a job with J or the Jobs button. Bonus cash lands while you work the shop."

Config.MILESTONES = { 5, 10, 25, 50, 100 }
Config.MILESTONE_BONUS = { 25, 50, 100, 200, 400 }

Config.ACHIEVEMENTS = {
	{ id = "first", name = "First Pour", blurb = "Serve your first smoothie." },
	{ id = "combo3", name = "Combo x3", blurb = "Serve three perfect orders in a row." },
	{ id = "combo5", name = "Combo x5", blurb = "Serve five perfect orders in a row." },
	{ id = "special", name = "Special Star", blurb = "Serve the daily special." },
	{ id = "ten", name = "Ten Served", blurb = "Serve ten smoothies." },
	{ id = "fifty", name = "Fifty Served", blurb = "Serve fifty smoothies." },
	{ id = "milestone", name = "Milestone Master", blurb = "Reach a lifetime milestone." },
	{ id = "spender", name = "Big Spender", blurb = "Buy your first upgrade." },
	{ id = "restocker", name = "Restocker", blurb = "Restock the fruit crate." },
	{ id = "spotless", name = "Spotless", blurb = "Clean a spill." },
	{ id = "level5", name = "Rising Star", blurb = "Reach level 5." },
	{ id = "lucky", name = "Lucky Day", blurb = "Score a lucky double." },
}

Config.ACHIEVEMENT_BY_ID = {}
for _, achievement in ipairs(Config.ACHIEVEMENTS) do
	Config.ACHIEVEMENT_BY_ID[achievement.id] = achievement
end

-- Set a real badge id from the Creator Dashboard to award a Roblox badge.
-- A value of 0 keeps the achievement in-game only and skips BadgeService.
Config.BADGES = {
	first = 0,
	combo3 = 0,
	combo5 = 0,
	special = 0,
	ten = 0,
	fifty = 0,
	milestone = 0,
	spender = 0,
	restocker = 0,
	spotless = 0,
	level5 = 0,
	lucky = 0,
}

-- AnalyticsService events are best effort and never block gameplay.
Config.ANALYTICS = true

Config.CUSTOMER_NAMES = {
	"Ava", "Ben", "Chloe", "Dev", "Ella", "Finn", "Grace", "Hugo",
	"Ivy", "Jai", "Kira", "Leo", "Maya", "Noah", "Olive", "Pip",
	"Quinn", "Rosa", "Sam", "Tara", "Uma", "Vik", "Wren", "Yara", "Zane",
}

Config.CUSTOMER_COLORS = {
	Color3.fromRGB(255, 145, 120),
	Color3.fromRGB(124, 196, 232),
	Color3.fromRGB(178, 158, 236),
	Color3.fromRGB(126, 208, 162),
	Color3.fromRGB(246, 194, 110),
	Color3.fromRGB(238, 142, 188),
}

Config.QUEUE_SLOTS = {
	Vector3.new(-4, 3.5, 9),
	Vector3.new(4, 3.5, 9),
	Vector3.new(-8, 3.5, 11),
	Vector3.new(8, 3.5, 11),
	Vector3.new(-12, 3.5, 13),
	Vector3.new(12, 3.5, 13),
	Vector3.new(0, 3.5, 15),
}

Config.PHASE_LABELS = {
	PREP = "Get ready",
	SHIFT = "Shop open",
	RESULTS = "Shift over",
}

-- Career shops. Each shop re-colours the room and changes the difficulty.
-- Stars are earned with a good shift in a shop, and they unlock the next shop.
Config.SHOPS = {
	{
		id = "hq",
		name = "Smoothie Squad HQ",
		blurb = "The original shop. Friendly pace and simple blends.",
		accent = Color3.fromRGB(150, 230, 200),
		counter = Color3.fromRGB(78, 125, 128),
		staffFloor = Color3.fromRGB(196, 214, 188),
		customerFloor = Color3.fromRGB(238, 214, 186),
		rug = Color3.fromRGB(188, 110, 120),
		sign = "SMOOTHIE SQUAD",
		sky = 15.5,
		spawnScale = 1,
		patienceScale = 1,
		maxTier = 1,
		unlockStars = 0,
	},
	{
		id = "beach",
		name = "Beach Bar",
		blurb = "Sunny seaside rush. Faster customers, brighter fruit.",
		accent = Color3.fromRGB(255, 201, 84),
		counter = Color3.fromRGB(232, 156, 96),
		staffFloor = Color3.fromRGB(246, 226, 178),
		customerFloor = Color3.fromRGB(255, 238, 196),
		rug = Color3.fromRGB(86, 184, 210),
		sign = "BEACH BAR",
		sky = 16.5,
		spawnScale = 0.85,
		patienceScale = 0.9,
		maxTier = 2,
		unlockStars = 2,
	},
	{
		id = "cosmic",
		name = "Cosmic Cooler",
		blurb = "Out-of-this-world orders. Fast queue and tidy tips.",
		accent = Color3.fromRGB(178, 158, 236),
		counter = Color3.fromRGB(96, 84, 160),
		staffFloor = Color3.fromRGB(150, 140, 200),
		customerFloor = Color3.fromRGB(206, 196, 240),
		rug = Color3.fromRGB(120, 210, 220),
		sign = "COSMIC COOLER",
		sky = 0.4,
		spawnScale = 0.72,
		patienceScale = 0.8,
		maxTier = 3,
		unlockStars = 5,
	},
	{
		id = "legend",
		name = "Legend Lounge",
		blurb = "The toughest shop. Complex blends and short patience.",
		accent = Color3.fromRGB(232, 96, 166),
		counter = Color3.fromRGB(132, 60, 96),
		staffFloor = Color3.fromRGB(210, 170, 190),
		customerFloor = Color3.fromRGB(246, 214, 228),
		rug = Color3.fromRGB(255, 214, 120),
		sign = "LEGEND LOUNGE",
		sky = 18.5,
		spawnScale = 0.62,
		patienceScale = 0.7,
		maxTier = 3,
		unlockStars = 9,
	},
}
Config.SHOP_BY_ID = {}
Config.SHOP_ORDER = {}
for index, shop in ipairs(Config.SHOPS) do
	Config.SHOP_BY_ID[shop.id] = shop
	Config.SHOP_ORDER[index] = shop.id
end
Config.DEFAULT_SHOP = "hq"
Config.STARS_PER_SHOP = 3

return Config
