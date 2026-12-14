-- Smoothie Squad server. Owns the shop, customers, cash and saved progress.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local DataStoreService = game:GetService("DataStoreService")
local TweenService = game:GetService("TweenService")
local Lighting = game:GetService("Lighting")
local BadgeService = game:GetService("BadgeService")
local AnalyticsService = nil
pcall(function()
	AnalyticsService = game:GetService("AnalyticsService")
end)

local Recipes = require(ReplicatedStorage:WaitForChild("SmoothieRecipes"))
local Config = require(ReplicatedStorage:WaitForChild("GameConfig"))

local counter = workspace:WaitForChild("Counter")
local blender = workspace:WaitForChild("Blender")
local customerMarker = workspace:WaitForChild("Customer")
local recipeBoardPart = workspace:WaitForChild("RecipeBoard")
local shiftBoardPart = workspace:WaitForChild("ShiftBoard")
local achievementBoardPart = workspace:WaitForChild("AchievementBoard")
local ingredientsFolder = workspace:WaitForChild("Ingredients")
local crate = workspace:WaitForChild("Crate")

local rng = Random.new(os.time())

customerMarker.Transparency = 1
customerMarker.CanCollide = false
customerMarker.CanQuery = false
customerMarker.CanTouch = false

pcall(function()
	Lighting.Brightness = 2.2
	Lighting.ClockTime = 14
	Lighting.Ambient = Color3.fromRGB(120, 110, 105)
	Lighting.OutdoorAmbient = Color3.fromRGB(145, 135, 125)
end)

local remotes = Instance.new("Folder")
remotes.Name = "SmoothieRemotes"
remotes.Parent = ReplicatedStorage

local function makeRemote(name)
	local event = Instance.new("RemoteEvent")
	event.Name = name
	event.Parent = remotes
	return event
end

local stateEvent = makeRemote("State")
local notifyEvent = makeRemote("Notify")
local openShopEvent = makeRemote("OpenShop")
local takeEvent = makeRemote("TakeOrder")
local addEvent = makeRemote("AddIngredient")
local clearEvent = makeRemote("Clear")
local blendEvent = makeRemote("Blend")
local buyEvent = makeRemote("BuyUpgrade")
local cosmeticEvent = makeRemote("BuyCosmetic")
local globalEvent = makeRemote("Global")
local globalRequest = makeRemote("RequestGlobal")
local tutorialDoneEvent = makeRemote("TutorialDone")
local tutorialResetEvent = makeRemote("TutorialReset")
local setJobEvent = makeRemote("SetJob")
local startShiftEvent = makeRemote("StartShift")
local juiceEvent = makeRemote("Juice")
local selectShopEvent = makeRemote("SelectShop")

local sfxGroup = ReplicatedStorage:FindFirstChild("SmoothieSFX")
if not sfxGroup then
	sfxGroup = Instance.new("SoundGroup")
	sfxGroup.Name = "SmoothieSFX"
	sfxGroup.Volume = Config.SFX_VOLUME
	sfxGroup.Parent = ReplicatedStorage
end

local musicGroup = ReplicatedStorage:FindFirstChild("SmoothieMusic")
if not musicGroup then
	musicGroup = Instance.new("SoundGroup")
	musicGroup.Name = "SmoothieMusic"
	musicGroup.Volume = Config.MUSIC_VOLUME
	musicGroup.Parent = ReplicatedStorage
end

local padSignal = ReplicatedStorage:FindFirstChild("SmoothiePadSignal")
if not padSignal then
	padSignal = Instance.new("BindableEvent")
	padSignal.Name = "SmoothiePadSignal"
	padSignal.Parent = ReplicatedStorage
end

local playerState = {}
local phase = "PREP"
local phaseEndsAt = os.clock() + Config.PREP_TIME
local special = nil
local queue = {}
local spillList = {}
local nextCustomerId = 0
local spawnTimer = 0
local specialJob = nil
local rushUntil = 0
local activeShopId = Config.DEFAULT_SHOP

local function currentShop()
	return Config.SHOP_BY_ID[activeShopId] or Config.SHOPS[1]
end

local function shiftGoal(st)
	if not st then
		return Config.SHIFT_GOAL_BASE
	end
	return math.min(10, Config.SHIFT_GOAL_BASE + math.floor((st.level - 1) / 2))
end

local function rushActive()
	return phase == "SHIFT" and os.clock() < rushUntil
end

local function serverReputation()
	local total, count = 0, 0
	for _, st in pairs(playerState) do
		total = total + (st.reputation or Config.REPUTATION_START)
		count = count + 1
	end
	if count == 0 then
		return Config.REPUTATION_START
	end
	return total / count
end

local function serverLevel()
	local best = 1
	for _, st in pairs(playerState) do
		local level = st.level or 1
		if level > best then
			best = level
		end
	end
	return best
end

local function vipChance()
	local rep = serverReputation()
	local offset = (rep - 50) / 50 * Config.VIP_REP_BONUS
	return math.clamp(Config.VIP_CHANCE + offset, Config.VIP_CHANCE * 0.5, Config.VIP_CHANCE + Config.VIP_REP_BONUS)
end

local function fmtMoney(value)
	local text = tostring(math.floor(value))
	local trimmed
	repeat
		text, trimmed = text:gsub("^(-?%d+)(%d%d%d)", "%1,%2")
	until trimmed == 0
	return "$" .. text
end

local function notify(player, text, color)
	notifyEvent:FireClient(player, text, color or Color3.fromRGB(245, 239, 224))
end

local function broadcast(text, color)
	for _, player in ipairs(Players:GetPlayers()) do
		notify(player, text, color)
	end
end

local function maxUpgrade(id)
	local best = 0
	for _, st in pairs(playerState) do
		local level = st.upgrades[id] or 0
		if level > best then
			best = level
		end
	end
	return best
end

local function maxQueue()
	return Config.MAX_QUEUE + maxUpgrade("queue")
end

local function spawnInterval()
	local shopScale = currentShop().spawnScale or 1
	if rushActive() then
		return Config.RUSH_SPAWN * shopScale
	end
	local upgrades = maxUpgrade("spawn") * 2
	local levelSpeed = math.min(3, math.max(0, (serverLevel() - 1) * Config.LEVEL_SPAWN_SCALE))
	local repSpeed = math.max(0, (serverReputation() - 50) / 50) * Config.REP_SPAWN_BONUS * Config.SPAWN_INTERVAL
	return math.max(3.5, Config.SPAWN_INTERVAL - upgrades - levelSpeed - repSpeed) * shopScale
end

local function shopTierCap()
	return math.max(1, math.min(Recipes.maxTierForLevel(serverLevel()), currentShop().maxTier or 3))
end

local function newState(data)
	local st = {
		cash = 0,
		xp = 0,
		level = 1,
		served = 0,
		perfects = 0,
		bestShift = 0,
		shifts = 0,
		bestCombo = 0,
		combo = 0,
		job = "Cashier",
		reputation = Config.REPUTATION_START,
		bestStars = 0,
		streak = 0,
		lastDay = 0,
		upgrades = {},
		owned = {},
		equipped = {},
		unlocked = {},
		mix = {},
		order = nil,
		luckyCharges = 0,
		lastBlend = 0,
		lastAdd = 0,
		shiftEarned = 0,
		shiftServed = 0,
		shiftPerfects = 0,
		shiftMissed = 0,
		lastShift = nil,
		milestoneIndex = 0,
		restockReadyAt = 0,
		tutorialDone = false,
		loaded = false,
		saving = false,
		saveQueued = false,
		lastGlobalSave = 0,
		shopId = Config.DEFAULT_SHOP,
		shopStars = {},
		careerStars = 0,
	}

	for id in pairs(Config.DEFAULT_OWNED) do
		st.owned[id] = true
	end
	for category, id in pairs(Config.DEFAULT_EQUIPPED) do
		st.equipped[category] = id
	end

	if type(data) == "table" then
		local function cleanNumber(value, fallback, maximum)
			if type(value) == "number" and value == value and value >= 0 and value < 1e12 then
				if maximum then
					return math.min(math.floor(value), maximum)
				end
				return math.floor(value)
			end
			return fallback
		end

		st.cash = cleanNumber(data.cash, 0)
		st.xp = cleanNumber(data.xp, 0)
		st.level = math.clamp(cleanNumber(data.level, 1), 1, #Config.LEVEL_XP)
		st.served = cleanNumber(data.served, 0)
		st.perfects = cleanNumber(data.perfects, 0)
		st.bestShift = cleanNumber(data.bestShift, 0)
		st.shifts = cleanNumber(data.shifts, 0)
		st.bestCombo = cleanNumber(data.bestCombo, 0)
		st.reputation = math.clamp(cleanNumber(data.reputation, Config.REPUTATION_START, 100), 0, 100)
		st.bestStars = math.clamp(cleanNumber(data.bestStars, 0, 3), 0, 3)
		st.streak = cleanNumber(data.streak, 0, Config.MAX_STREAK)
		st.lastDay = cleanNumber(data.lastDay, 0)
		st.tutorialDone = data.tutorialDone == true

		if type(data.upgrades) == "table" then
			for id, definition in pairs(Config.UPGRADE_BY_ID) do
				st.upgrades[id] = math.clamp(cleanNumber(data.upgrades[id], 0), 0, definition.max)
			end
		end
		if type(data.owned) == "table" then
			for id in pairs(data.owned) do
				if Config.COSMETIC_BY_ID[id] then
					st.owned[id] = true
				end
			end
		end
		if type(data.equipped) == "table" then
			for category, id in pairs(data.equipped) do
				local cosmetic = Config.COSMETIC_BY_ID[id]
				if cosmetic and cosmetic.category == category and st.owned[id] then
					st.equipped[category] = id
				end
			end
		end
		if type(data.unlocked) == "table" then
			for id in pairs(data.unlocked) do
				if Config.ACHIEVEMENT_BY_ID[id] then
					st.unlocked[id] = true
				end
			end
		end
		if Config.SHOP_BY_ID[data.shopId] then
			st.shopId = data.shopId
		end
		if type(data.shopStars) == "table" then
			for _, shop in ipairs(Config.SHOPS) do
				st.shopStars[shop.id] = cleanNumber(data.shopStars[shop.id], 0, Config.STARS_PER_SHOP)
			end
		end
	end

	local starTotal = 0
	for _, value in pairs(st.shopStars) do
		starTotal = starTotal + value
	end
	st.careerStars = starTotal

	while st.milestoneIndex < #Config.MILESTONES and st.served >= Config.MILESTONES[st.milestoneIndex + 1] do
		st.milestoneIndex = st.milestoneIndex + 1
	end

	return st
end

local function snapshot(st)
	return {
		cash = st.cash,
		xp = st.xp,
		level = st.level,
		served = st.served,
		perfects = st.perfects,
		bestShift = st.bestShift,
		shifts = st.shifts,
		bestCombo = st.bestCombo,
		reputation = st.reputation,
		bestStars = st.bestStars,
		streak = st.streak,
		lastDay = st.lastDay,
		upgrades = st.upgrades,
		owned = st.owned,
		equipped = st.equipped,
		unlocked = st.unlocked,
		shopId = st.shopId,
		shopStars = st.shopStars,
		careerStars = st.careerStars,
		tutorialDone = st.tutorialDone,
	}
end

local store = nil
local storeWarned = false
pcall(function()
	store = DataStoreService:GetDataStore("SmoothieSquad_v1")
end)

local storeAvailable = store ~= nil
local globalStore = nil
pcall(function()
	globalStore = DataStoreService:GetOrderedDataStore(Config.GLOBAL_LEADERBOARD)
end)
local globalTop = {}

local function loadData(player)
	if not store then
		return nil
	end
	local ok, data = pcall(function()
		return store:GetAsync("player_" .. player.UserId)
	end)
	if ok and type(data) == "table" then
		return data
	end
	if not ok then
		storeAvailable = false
		if not storeWarned then
			storeWarned = true
			warn("[SmoothieSquad] Progress saving is off for this server: " .. tostring(data))
		end
	end
	return nil
end

local function mergeSnapshots(old, new)
	if type(old) ~= "table" then
		return new
	end
	local merged = new
	local function larger(a, b)
		local left = tonumber(a) or 0
		local right = tonumber(b) or 0
		return math.max(left, right)
	end
	merged.cash = new.cash
	merged.xp = larger(old.xp, new.xp)
	merged.served = larger(old.served, new.served)
	merged.perfects = larger(old.perfects, new.perfects)
	merged.bestShift = larger(old.bestShift, new.bestShift)
	merged.shifts = larger(old.shifts, new.shifts)
	merged.bestCombo = larger(old.bestCombo, new.bestCombo)
	merged.bestStars = larger(old.bestStars, new.bestStars)
	merged.reputation = math.clamp(tonumber(new.reputation) or Config.REPUTATION_START, 0, 100)
	merged.streak = tonumber(new.streak) or 0
	merged.lastDay = tonumber(new.lastDay) or 0
	merged.tutorialDone = new.tutorialDone == true
	merged.equipped = new.equipped

	if type(old.upgrades) == "table" then
		for id, level in pairs(old.upgrades) do
			if type(level) == "number" then
				merged.upgrades[id] = math.max(merged.upgrades[id] or 0, math.floor(level))
			end
		end
	end
	if type(old.owned) == "table" then
		for id, owned in pairs(old.owned) do
			if owned then
				merged.owned[id] = true
			end
		end
	end
	if type(old.unlocked) == "table" then
		for id, done in pairs(old.unlocked) do
			if done then
				merged.unlocked[id] = true
			end
		end
	end
	merged.shopId = new.shopId
	local stars = {}
	if type(new.shopStars) == "table" then
		for id, value in pairs(new.shopStars) do
			stars[id] = value
		end
	end
	if type(old.shopStars) == "table" then
		for id, value in pairs(old.shopStars) do
			if type(value) == "number" then
				stars[id] = math.max(stars[id] or 0, math.floor(value))
			end
		end
	end
	merged.shopStars = stars
	local careerTotal = 0
	for _, value in pairs(stars) do
		careerTotal = careerTotal + value
	end
	merged.careerStars = careerTotal
	return merged
end

local function saveData(player, st)
	if not store or not st or not st.loaded then
		return
	end
	if st.saving then
		st.saveQueued = true
		return
	end
	st.saving = true
	local data = snapshot(st)
	local ok = false
	local err = nil
	for attempt = 1, 2 do
		ok, err = pcall(function()
			store:UpdateAsync("player_" .. player.UserId, function(old)
				return mergeSnapshots(old, data)
			end)
		end)
		if ok then
			break
		end
		task.wait(0.3 * attempt)
	end
	st.saving = false
	if not ok then
		storeAvailable = false
		if not storeWarned then
			storeWarned = true
			warn("[SmoothieSquad] Progress save failed: " .. tostring(err))
		end
	end
	if st.saveQueued then
		st.saveQueued = false
		task.spawn(function()
			saveData(player, st)
		end)
	end
	if globalStore then
		local now = os.clock()
		if now - (st.lastGlobalSave or 0) > 25 then
			st.lastGlobalSave = now
			local cash = math.floor(st.cash)
			task.spawn(function()
				pcall(function()
					globalStore:SetAsync(tostring(player.UserId), cash)
				end)
			end)
		end
	end
end

local function ensureLeaderstats(player)
	local folder = player:FindFirstChild("leaderstats")
	if folder then
		return folder
	end
	folder = Instance.new("Folder")
	folder.Name = "leaderstats"
	folder.Parent = player
	local cash = Instance.new("IntValue")
	cash.Name = "Cash"
	cash.Parent = folder
	local served = Instance.new("IntValue")
	served.Name = "Served"
	served.Parent = folder
	local level = Instance.new("IntValue")
	level.Name = "Level"
	level.Value = 1
	level.Parent = folder
	return folder
end

local function unlockedCount(st)
	local count = 0
	for _ in pairs(st.unlocked) do
		count = count + 1
	end
	return count
end

local function publicState(st)
	local order = nil
	if st.order then
		local record = nil
		for _, item in ipairs(queue) do
			if item.id == st.order.customerId then
				record = item
				break
			end
		end
		order = {
			name = st.order.recipe.name,
			customer = st.order.customer,
			ingredients = st.order.recipe.ingredients,
			price = st.order.price,
			patience = record and record.patienceLeft or nil,
			maxPatience = record and record.maxPatience or nil,
			vip = record and record.vip or false,
		}
	end

	return {
		cash = st.cash,
		xp = st.xp,
		level = st.level,
		served = st.served,
		perfects = st.perfects,
		combo = st.combo,
		bestCombo = st.bestCombo,
		bestShift = st.bestShift,
		bestStars = st.bestStars,
		reputation = st.reputation,
		streak = st.streak,
		shiftGoal = shiftGoal(st),
		shiftGoalBonus = Config.SHIFT_GOAL_BONUS,
		jobOfShift = specialJob,
		rushActive = rushActive(),
		shifts = st.shifts,
		job = st.job,
		mix = st.mix,
		upgrades = st.upgrades,
		owned = st.owned,
		equipped = st.equipped,
		luckyCharges = st.luckyCharges,
		order = order,
		phase = phase,
		phaseTime = math.max(0, math.ceil(phaseEndsAt - os.clock())),
		queue = #queue,
		maxQueue = maxQueue(),
		shiftEarned = st.shiftEarned,
		shiftServed = st.shiftServed,
		shiftPerfects = st.shiftPerfects,
		shiftMissed = st.shiftMissed,
		lastShift = st.lastShift,
		unlocked = st.unlocked,
		achievementCount = unlockedCount(st),
		special = special and special.name or nil,
		shopId = st.shopId,
		activeShop = activeShopId,
		shopStars = st.shopStars,
		careerStars = st.careerStars,
		tutorialDone = st.tutorialDone,
		saveEnabled = storeAvailable,
	}
end

local function push(player)
	local st = playerState[player]
	if st then
		stateEvent:FireClient(player, publicState(st))
	end
end

local function applyDailyBonus(player, st)
	if not st then
		return
	end
	local day = math.floor(os.time() / 86400)
	if st.lastDay == day then
		return
	end
	if st.lastDay == day - 1 then
		st.streak = math.min(Config.MAX_STREAK, (st.streak or 0) + 1)
	else
		st.streak = 1
	end
	st.lastDay = day
	local bonus = math.min(Config.DAILY_BONUS_MAX, Config.DAILY_BONUS * st.streak)
	st.cash = st.cash + bonus
	notify(player, "Day " .. st.streak .. " streak! +" .. fmtMoney(bonus), Color3.fromRGB(255, 214, 120))
	push(player)
	task.spawn(function()
		saveData(player, st)
	end)
end

local function track(player, eventName)
	if not Config.ANALYTICS or not AnalyticsService then
		return
	end
	pcall(function()
		if AnalyticsService.LogCustomEvent then
			AnalyticsService:LogCustomEvent(player, eventName)
		end
	end)
end

local function awardBadge(player, achievementId)
	local badgeId = Config.BADGES and Config.BADGES[achievementId]
	if not badgeId or badgeId <= 0 then
		return
	end
	pcall(function()
		BadgeService:AwardBadge(player.UserId, badgeId)
	end)
end

local function unlock(player, st, id)
	if st.unlocked[id] then
		return
	end
	local definition = Config.ACHIEVEMENT_BY_ID[id]
	if not definition then
		return
	end
	st.unlocked[id] = true
	notify(player, "Achievement: " .. definition.name, Color3.fromRGB(255, 214, 120))
	awardBadge(player, id)
	track(player, "achievement_" .. id)
end

local function confetti(player)
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	local colors = { Color3.fromRGB(150, 230, 200), Color3.fromRGB(255, 214, 120), Color3.fromRGB(232, 96, 166), Color3.fromRGB(124, 196, 232) }
	for index = 1, 12 do
		local piece = Instance.new("Part")
		piece.Name = "Confetti"
		piece.Size = Vector3.new(0.4, 0.4, 0.4)
		piece.Color = colors[(index % #colors) + 1]
		piece.Material = Enum.Material.Neon
		piece.Anchored = false
		piece.CanCollide = false
		piece.CanQuery = false
		piece.CanTouch = false
		piece.CFrame = root.CFrame * CFrame.new(rng:NextNumber(-2, 2), 2, rng:NextNumber(-2, 2))
		piece.AssemblyLinearVelocity = Vector3.new(rng:NextNumber(-8, 8), rng:NextNumber(8, 16), rng:NextNumber(-8, 8))
		piece.Parent = workspace
		task.delay(2, function()
			piece:Destroy()
		end)
	end
end

local function floatCash(part, amount, color)
	if not part then
		return
	end
	local anchor = Instance.new("Part")
	anchor.Name = "CashPopup"
	anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Transparency = 1
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.CanTouch = false
	anchor.CFrame = part.CFrame * CFrame.new(rng:NextNumber(-1.5, 1.5), 3, rng:NextNumber(-1.5, 1.5))
	anchor.Parent = workspace
	local billboard = Instance.new("BillboardGui")
	billboard.Size = UDim2.new(0, 120, 0, 40)
	billboard.AlwaysOnTop = true
	billboard.Parent = anchor
	local label = Instance.new("TextLabel")
	label.Size = UDim2.new(1, 0, 1, 0)
	label.BackgroundTransparency = 1
	label.Font = Enum.Font.GothamBold
	label.TextScaled = true
	label.TextColor3 = color or Color3.fromRGB(255, 214, 120)
	label.Text = "+" .. fmtMoney(amount)
	label.Parent = billboard
	TweenService:Create(anchor, TweenInfo.new(1.2, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { CFrame = anchor.CFrame + Vector3.new(0, 4, 0) }):Play()
	TweenService:Create(label, TweenInfo.new(1.2), { TextTransparency = 1 }):Play()
	task.delay(1.3, function()
		anchor:Destroy()
	end)
end

local function addXp(player, st, amount)
	st.xp = st.xp + amount
	local levelled = false
	while st.level < #Config.LEVEL_XP and st.xp >= Config.LEVEL_XP[st.level + 1] do
		st.level = st.level + 1
		local bonus = Config.LEVEL_CASH_BONUS * st.level
		st.cash = st.cash + bonus
		levelled = true
		notify(player, "Level " .. st.level .. "! +" .. fmtMoney(bonus), Color3.fromRGB(150, 230, 200))
	end
	if levelled then
		confetti(player)
		juiceEvent:FireClient(player, "level", st.level)
		track(player, "level_up")
	end
	if levelled and st.level >= 5 then
		unlock(player, st, "level5")
	end
end

local function checkMilestones(player, st)
	local nextIndex = st.milestoneIndex + 1
	if nextIndex <= #Config.MILESTONES and st.served >= Config.MILESTONES[nextIndex] then
		st.milestoneIndex = nextIndex
		local bonus = Config.MILESTONE_BONUS[nextIndex]
		st.cash = st.cash + bonus
		if phase == "SHIFT" then
			st.shiftEarned = st.shiftEarned + bonus
		end
		notify(player, "Milestone! +" .. fmtMoney(bonus), Color3.fromRGB(255, 214, 120))
		unlock(player, st, "milestone")
	end
end

local function sparkles(part)
	local effect = Instance.new("Sparkles")
	effect.SparkleColor = Color3.fromRGB(255, 120, 200)
	effect.Parent = part
	task.delay(1, function()
		if effect then
			effect:Destroy()
		end
	end)
end

local function playSoundAt(part, soundId, volume, pitch)
	if not part or not soundId or soundId == "" then
		return
	end
	local sound = Instance.new("Sound")
	sound.SoundId = soundId
	sound.Volume = volume or Config.SFX_VOLUME
	sound.PlaybackSpeed = pitch or 1
	sound.SoundGroup = sfxGroup
	sound.Parent = part
	sound:Play()
	task.delay(3, function()
		if sound then
			sound:Destroy()
		end
	end)
end

local function countUpgrades(st)
	local total = 0
	for _, level in pairs(st.upgrades) do
		total = total + level
	end
	return total
end

local function maybeFinishTutorial(player, st)
	if st.tutorialDone then
		return
	end
	if st.served >= 1 and countUpgrades(st) > 0 then
		st.tutorialDone = true
		notify(player, "Tutorial complete! You know the loop.", Color3.fromRGB(150, 230, 200))
		task.spawn(function()
			saveData(player, st)
		end)
	end
end

local function findCustomer(id)
	for index, record in ipairs(queue) do
		if record.id == id then
			return record, index
		end
	end
	return nil
end

local function bubbleText(record)
	local price = record.recipe.price
	if special and record.recipe.name == special.name then
		price = price * 2
	end
	if record.vip then
		price = math.floor(price * Config.VIP_MULTIPLIER)
	end
	local tag = record.vip and "VIP " or ""
	if record.assigned then
		return tag .. record.name .. "\nServing " .. record.assigned.Name
	end
	return tag .. record.name .. "\n" .. record.recipe.name .. "\n" .. Recipes.label(record.recipe) .. "  " .. fmtMoney(price)
end

local function refreshCustomer(record)
	if record.label then
		record.label.Text = bubbleText(record)
	end
	if record.patienceFill then
		local maxPatience = math.max(1, record.maxPatience or Config.CUSTOMER_PATIENCE)
		local left = math.clamp(record.patienceLeft or maxPatience, 0, maxPatience)
		local ratio = left / maxPatience
		record.patienceFill.Size = UDim2.new(ratio, 0, 1, 0)
		if ratio > 0.5 then
			record.patienceFill.BackgroundColor3 = Color3.fromRGB(120, 210, 150)
		elseif ratio > 0.25 then
			record.patienceFill.BackgroundColor3 = Color3.fromRGB(235, 190, 90)
		else
			record.patienceFill.BackgroundColor3 = Color3.fromRGB(225, 100, 90)
		end
	end
end

local function updateQueuePositions()
	for index, record in ipairs(queue) do
		if record.pivot and not record.served then
			local slot = Config.QUEUE_SLOTS[math.min(index, #Config.QUEUE_SLOTS)]
			if slot then
				local target = CFrame.lookAt(slot, Vector3.new(0, slot.Y, 0))
				TweenService:Create(
					record.pivot,
					TweenInfo.new(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
					{ Value = target }
				):Play()
			end
		end
	end
end

local function removeCustomer(record, angry)
	record.served = true
	if angry and record.body then
		record.body.Color = Color3.fromRGB(200, 90, 80)
	end
	for index, item in ipairs(queue) do
		if item == record then
			table.remove(queue, index)
			break
		end
	end
	if record.pivot then
		local target = record.pivot.Value * CFrame.new(0, 4, 0)
		TweenService:Create(
			record.pivot,
			TweenInfo.new(0.5, Enum.EasingStyle.Back, Enum.EasingDirection.In),
			{ Value = target }
		):Play()
	end
	if record.parts then
		for _, part in ipairs(record.parts) do
			TweenService:Create(part, TweenInfo.new(0.5), { Transparency = 1 }):Play()
		end
	end
	task.delay(0.6, function()
		if record.model then
			record.model:Destroy()
		end
	end)
	updateQueuePositions()
end

local function angryLeave(record)
	if record.served or record.angry then
		return
	end
	record.angry = true
	local assigned = record.assigned
	for player, st in pairs(playerState) do
		if st.order and st.order.customerId == record.id then
			st.order = nil
			st.combo = 0
			st.shiftMissed = (st.shiftMissed or 0) + 1
			st.reputation = math.max(0, (st.reputation or Config.REPUTATION_START) - Config.REPUTATION_LOSS)
			notify(player, record.name .. " ran out of patience. Combo lost.", Color3.fromRGB(235, 120, 100))
			push(player)
		end
	end
	if not assigned then
		broadcast(record.name .. " left the queue. Take orders faster!", Color3.fromRGB(235, 190, 90))
	end
	playSoundAt(record.body, Config.SOUNDS.wrong, 0.5, 0.8)
	removeCustomer(record, true)
end

local function makeCustomerPart(model, name, size, color, offset, spawnCFrame)
	local part = Instance.new("Part")
	part.Name = name
	part.Size = size
	part.Color = color
	part.Material = Enum.Material.SmoothPlastic
	part.Anchored = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	part.CFrame = spawnCFrame * offset
	part.Parent = model
	return part
end

local function animateCustomer(record, value)
	local delta = (value.Position - record.lastPos).Magnitude
	record.lastPos = value.Position
	local moving = delta > 0.003
	if moving then
		record.walkPhase = (record.walkPhase or 0) + delta * 3.4
	else
		record.walkPhase = (record.walkPhase or 0) * 0.85
	end
	local wave = math.sin(record.walkPhase)
	for _, limb in ipairs(record.limbs) do
		local angle = wave * limb.amp * limb.sign
		if not moving then
			angle = math.sin(record.walkPhase) * 0.05 * limb.sign
		end
		limb.part.CFrame = value * CFrame.new(limb.joint) * CFrame.Angles(angle, 0, 0) * CFrame.new(limb.center)
	end
	if moving then
		local now = os.clock()
		if now - (record.lastStep or 0) > 0.4 then
			record.lastStep = now
			playSoundAt(record.body, Config.SOUNDS.step, 0.14, 0.9 + rng:NextNumber(0, 0.25))
		end
	end
end

local function makeCustomer(record)
	local spawnCFrame = CFrame.lookAt(Vector3.new(0, 3.5, 25.5), Vector3.new(0, 3.5, 0))
	local model = Instance.new("Model")
	model.Name = "Customer_" .. tostring(record.id)

	local body = makeCustomerPart(model, "CustomerBody", Vector3.new(3, 5, 2.8), record.color, CFrame.new(), spawnCFrame)
	local eyeLeft = makeCustomerPart(model, "CustomerEyeLeft", Vector3.new(0.5, 0.65, 0.3), Color3.fromRGB(25, 20, 18), CFrame.new(-0.62, 0.7, -1.25), spawnCFrame)
	local eyeRight = makeCustomerPart(model, "CustomerEyeRight", Vector3.new(0.5, 0.65, 0.3), Color3.fromRGB(25, 20, 18), CFrame.new(0.62, 0.7, -1.25), spawnCFrame)
	local mouth = makeCustomerPart(model, "CustomerMouth", Vector3.new(0.9, 0.16, 0.18), Color3.fromRGB(25, 20, 18), CFrame.new(0, 0.2, -1.34), spawnCFrame)
	local legColor = Color3.fromRGB(math.floor(record.color.R * 183), math.floor(record.color.G * 183), math.floor(record.color.B * 183))
	local legLeft = makeCustomerPart(model, "CustomerLegLeft", Vector3.new(0.9, 1.7, 1.1), legColor, CFrame.new(-0.75, -2.15, 0), spawnCFrame)
	local legRight = makeCustomerPart(model, "CustomerLegRight", Vector3.new(0.9, 1.7, 1.1), legColor, CFrame.new(0.75, -2.15, 0), spawnCFrame)
	local armLeft = makeCustomerPart(model, "CustomerArmLeft", Vector3.new(0.75, 2.2, 0.9), record.color, CFrame.new(-1.95, 0.4, 0), spawnCFrame)
	local armRight = makeCustomerPart(model, "CustomerArmRight", Vector3.new(0.75, 2.2, 0.9), record.color, CFrame.new(1.95, 0.4, 0), spawnCFrame)
	local hairPalette = {
		Color3.fromRGB(58, 40, 30),
		Color3.fromRGB(96, 60, 40),
		Color3.fromRGB(30, 26, 24),
		Color3.fromRGB(140, 88, 44),
	}
	local hair = makeCustomerPart(model, "CustomerHair", Vector3.new(2.75, 0.85, 2.45), hairPalette[rng:NextInteger(1, #hairPalette)], CFrame.new(0, 2.35, 0.05), spawnCFrame)
	local browLeft = makeCustomerPart(model, "CustomerBrowLeft", Vector3.new(0.55, 0.12, 0.16), Color3.fromRGB(40, 30, 26), CFrame.new(-0.62, 1.1, -1.36), spawnCFrame)
	local browRight = makeCustomerPart(model, "CustomerBrowRight", Vector3.new(0.55, 0.12, 0.16), Color3.fromRGB(40, 30, 26), CFrame.new(0.62, 1.1, -1.36), spawnCFrame)
	local shoeLeft = makeCustomerPart(model, "CustomerShoeLeft", Vector3.new(1.05, 0.45, 1.5), Color3.fromRGB(42, 34, 30), CFrame.new(-0.75, -3.0, -0.2), spawnCFrame)
	local shoeRight = makeCustomerPart(model, "CustomerShoeRight", Vector3.new(1.05, 0.45, 1.5), Color3.fromRGB(42, 34, 30), CFrame.new(0.75, -3.0, -0.2), spawnCFrame)
	model.PrimaryPart = body
	model.Parent = workspace

	record.limbs = {
		{ part = legLeft, joint = Vector3.new(-0.75, -1.3, 0), center = Vector3.new(0, -0.85, 0), sign = 1, amp = 0.6 },
		{ part = legRight, joint = Vector3.new(0.75, -1.3, 0), center = Vector3.new(0, -0.85, 0), sign = -1, amp = 0.6 },
		{ part = armLeft, joint = Vector3.new(-1.5, 1.5, 0), center = Vector3.new(-0.45, -1.1, 0), sign = -1, amp = 0.45 },
		{ part = armRight, joint = Vector3.new(1.5, 1.5, 0), center = Vector3.new(0.45, -1.1, 0), sign = 1, amp = 0.45 },
	}
	record.lastPos = spawnCFrame.Position
	record.walkPhase = 0

	local pivot = Instance.new("CFrameValue")
	pivot.Name = "CustomerPivot"
	pivot.Value = spawnCFrame
	pivot.Parent = model
	pivot.Changed:Connect(function(value)
		if model.Parent then
			model:PivotTo(value)
			animateCustomer(record, value)
		end
	end)

	local billboard = Instance.new("BillboardGui")
	billboard.Name = "OrderBubble"
	billboard.Size = UDim2.new(0, 190, 0, 104)
	billboard.StudsOffset = Vector3.new(0, 3.2, 0)
	billboard.AlwaysOnTop = true
	billboard.MaxDistance = 90
	billboard.Parent = body

	local label = Instance.new("TextLabel")
	label.Name = "Text"
	label.Size = UDim2.new(1, 0, 1, -14)
	label.BackgroundTransparency = 0.15
	label.BackgroundColor3 = Color3.fromRGB(34, 28, 24)
	label.TextColor3 = Color3.fromRGB(245, 239, 224)
	label.Font = Enum.Font.Gotham
	label.TextSize = 15
	label.TextWrapped = true
	label.Text = ""
	label.Parent = billboard

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 10)
	corner.Parent = label

	local stroke = Instance.new("UIStroke")
	stroke.Color = Color3.fromRGB(112, 163, 167)
	stroke.Thickness = 1.5
	stroke.Parent = label

	local barBack = Instance.new("Frame")
	barBack.Name = "PatienceBack"
	barBack.AnchorPoint = UDim2.new(0, 0, 1, 0)
	barBack.Position = UDim2.new(0, 8, 1, -8)
	barBack.Size = UDim2.new(1, -16, 0, 6)
	barBack.BackgroundColor3 = Color3.fromRGB(20, 16, 14)
	barBack.BorderSizePixel = 0
	barBack.Parent = billboard
	local barCorner = Instance.new("UICorner")
	barCorner.CornerRadius = UDim.new(0, 3)
	barCorner.Parent = barBack

	local barFill = Instance.new("Frame")
	barFill.Name = "PatienceFill"
	barFill.Size = UDim2.new(1, 0, 1, 0)
	barFill.BorderSizePixel = 0
	barFill.BackgroundColor3 = Color3.fromRGB(120, 210, 150)
	barFill.Parent = barBack
	local fillCorner = Instance.new("UICorner")
	fillCorner.CornerRadius = UDim.new(0, 3)
	fillCorner.Parent = barFill

	record.model = model
	record.body = body
	record.parts = { body, eyeLeft, eyeRight, mouth, legLeft, legRight, armLeft, armRight, hair, browLeft, browRight, shoeLeft, shoeRight }
	record.pivot = pivot
	record.label = label
	record.patienceFill = barFill

	if record.vip then
		local crown = Instance.new("Part")
		crown.Name = "VipCrown"
		crown.Shape = Enum.PartType.Ball
		crown.Size = Vector3.new(1.3, 1.3, 1.3)
		crown.Color = Color3.fromRGB(255, 201, 84)
		crown.Material = Enum.Material.Neon
		crown.Anchored = true
		crown.CanCollide = false
		crown.CanQuery = false
		crown.CanTouch = false
		crown.CFrame = spawnCFrame * CFrame.new(0, 2.9, 0)
		crown.Parent = model
		table.insert(record.parts, crown)
		local emitter = Instance.new("ParticleEmitter")
		emitter.Texture = "rbxasset://textures/particles/sparkles_main.dds"
		emitter.Rate = 8
		emitter.Lifetime = NumberRange.new(0.4, 0.9)
		emitter.Speed = NumberRange.new(0.3, 1)
		emitter.SpreadAngle = Vector2.new(180, 180)
		emitter.Size = NumberSequence.new(0.2, 0)
		emitter.Color = ColorSequence.new(Color3.fromRGB(255, 214, 120))
		emitter.LightEmission = 0.7
		emitter.Parent = body
	else
		local roll = rng:NextNumber()
		if roll < 0.3 then
			local hat = makeCustomerPart(model, "CustomerHat", Vector3.new(2.2, 0.9, 2.2), Config.CUSTOMER_COLORS[rng:NextInteger(1, #Config.CUSTOMER_COLORS)], CFrame.new(0, 2.85, 0), spawnCFrame)
			table.insert(record.parts, hat)
		elseif roll < 0.55 then
			local glassesL = makeCustomerPart(model, "CustomerGlassesL", Vector3.new(0.8, 0.5, 0.2), Color3.fromRGB(25, 20, 18), CFrame.new(-0.62, 0.75, -1.35), spawnCFrame)
			local glassesR = makeCustomerPart(model, "CustomerGlassesR", Vector3.new(0.8, 0.5, 0.2), Color3.fromRGB(25, 20, 18), CFrame.new(0.62, 0.75, -1.35), spawnCFrame)
			table.insert(record.parts, glassesL)
			table.insert(record.parts, glassesR)
		elseif roll < 0.75 then
			local bow = makeCustomerPart(model, "CustomerBow", Vector3.new(1.3, 0.4, 0.3), Color3.fromRGB(200, 70, 80), CFrame.new(0, -0.9, -1.45), spawnCFrame)
			table.insert(record.parts, bow)
		end
	end

	refreshCustomer(record)
	playSoundAt(body, Config.SOUNDS.arrive, 0.3, 1.1)

	local slot = Config.QUEUE_SLOTS[math.min(#queue, #Config.QUEUE_SLOTS)] or Config.QUEUE_SLOTS[1]
	local target = CFrame.lookAt(slot, Vector3.new(0, slot.Y, 0))
	TweenService:Create(
		pivot,
		TweenInfo.new(1.6, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ Value = target }
	):Play()
end

local function spawnCustomer()
	if #queue >= maxQueue() then
		return
	end
	local maxTier = shopTierCap()
	local recipe = Recipes.random(rng, maxTier)
	local name = Config.CUSTOMER_NAMES[rng:NextInteger(1, #Config.CUSTOMER_NAMES)]
	local color = Config.CUSTOMER_COLORS[rng:NextInteger(1, #Config.CUSTOMER_COLORS)]
	local patience = Config.CUSTOMER_PATIENCE * (currentShop().patienceScale or 1)
	nextCustomerId = nextCustomerId + 1
	local record = {
		id = nextCustomerId,
		name = name,
		recipe = recipe,
		color = color,
		assigned = nil,
		served = false,
		angry = false,
		vip = rng:NextNumber() < vipChance(),
		patienceLeft = patience,
		maxPatience = patience,
	}
	table.insert(queue, record)
	makeCustomer(record)
	if record.vip then
		broadcast("VIP " .. record.name .. " is in the queue!", Color3.fromRGB(255, 214, 120))
	end
	updateQueuePositions()
end

local function clearCustomers()
	for _, record in ipairs(queue) do
		if record.model then
			record.model:Destroy()
		end
	end
	queue = {}
end

local cupLayers = {}
local function buildCup()
	local cup = Instance.new("Part")
	cup.Name = "SmoothieCupDisplay"
	cup.Size = Vector3.new(2, 2.6, 2)
	cup.CFrame = CFrame.new(4, 5.4, 4)
	cup.Anchored = true
	cup.CanCollide = false
	cup.CanQuery = false
	cup.CanTouch = false
	cup.Material = Enum.Material.Glass
	cup.Color = Color3.fromRGB(235, 240, 245)
	cup.Transparency = 0.35
	cup.Parent = workspace

	local straw = Instance.new("Part")
	straw.Name = "SmoothieStraw"
	straw.Size = Vector3.new(0.16, 2.8, 0.16)
	straw.CFrame = CFrame.new(4.55, 5.9, 4) * CFrame.Angles(0, 0, math.rad(15))
	straw.Anchored = true
	straw.CanCollide = false
	straw.CanQuery = false
	straw.CanTouch = false
	straw.Color = Color3.fromRGB(232, 96, 166)
	straw.Material = Enum.Material.SmoothPlastic
	straw.Parent = workspace

	for index = 1, Config.MAX_MIX do
		local layer = Instance.new("Part")
		layer.Name = "SmoothieLayer" .. index
		layer.Size = Vector3.new(1.7, 0.34, 1.7)
		layer.CFrame = CFrame.new(4, 4.3 + (index - 1) * 0.36, 4)
		layer.Anchored = true
		layer.CanCollide = false
		layer.CanQuery = false
		layer.CanTouch = false
		layer.Material = Enum.Material.SmoothPlastic
		layer.Transparency = 1
		layer.Parent = workspace
		cupLayers[index] = layer
	end
end

local function updateCup(mix)
	for index, layer in ipairs(cupLayers) do
		local ingredient = mix[index]
		if ingredient then
			layer.Color = Config.INGREDIENT_COLORS[ingredient] or Color3.fromRGB(255, 255, 255)
			layer.Transparency = 0.05
		else
			layer.Transparency = 1
		end
	end
end

local function makeBoard(part, name, size, offset)
	local board = part:FindFirstChild(name)
	if board then
		return board, board:FindFirstChild("Text")
	end
	board = Instance.new("BillboardGui")
	board.Name = name
	board.Size = size
	board.StudsOffset = offset
	board.AlwaysOnTop = true
	board.MaxDistance = 100
	board.Parent = part

	local label = Instance.new("TextLabel")
	label.Name = "Text"
	label.Size = UDim2.new(1, 0, 1, 0)
	label.BackgroundTransparency = 0.22
	label.BackgroundColor3 = Color3.fromRGB(28, 23, 20)
	label.TextColor3 = Color3.fromRGB(245, 239, 224)
	label.Font = Enum.Font.Gotham
	label.TextWrapped = true
	label.Text = ""
	label.Parent = board

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0, 10)
	corner.Parent = label

	local stroke = Instance.new("UIStroke")
	stroke.Color = Color3.fromRGB(112, 163, 167)
	stroke.Thickness = 1.5
	stroke.Parent = label

	return board, label
end

-- Map layout and decoration. Runs once on the server so the place reads like a shop,
-- with the staff work area at the back and customers queuing at the front counter.
local function mapPart(name, size, cframe, color, material, canCollide)
	local part = Instance.new("Part")
	part.Name = name
	part.Size = size
	part.CFrame = cframe
	part.Anchored = true
	part.CanCollide = canCollide == true
	part.CanQuery = false
	part.CanTouch = false
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	part.Color = color or Color3.fromRGB(220, 210, 195)
	part.Material = material or Enum.Material.SmoothPlastic
	part.Parent = workspace
	return part
end

local function movePart(part, cframe, size)
	if not part then
		return
	end
	part.CFrame = cframe
	if size then
		part.Size = size
	end
end

local shopSignLabel = nil

local function buildMap()
	movePart(workspace:FindFirstChild("SpawnLocation"), CFrame.new(0, 1, -23) * CFrame.Angles(0, math.rad(180), 0), Vector3.new(10, 1, 10))
	movePart(counter, CFrame.new(0, 2, 4), Vector3.new(20, 4, 4))
	movePart(blender, CFrame.new(0, 3.5, -6), Vector3.new(3, 2, 3))
	movePart(workspace:FindFirstChild("Customer"), CFrame.new(0, 2.5, 18))
	movePart(recipeBoardPart, CFrame.new(0, 8, -29.5), Vector3.new(14, 6, 0.5))
	movePart(shiftBoardPart, CFrame.new(-29.5, 8, -16), Vector3.new(0.5, 4, 10))
	movePart(achievementBoardPart, CFrame.new(29.5, 7, 14))
	movePart(crate, CFrame.new(-20, 1, -18))
	movePart(workspace:FindFirstChild("BuyPad"), CFrame.new(-16, 0.5, -24))
	movePart(workspace:FindFirstChild("LuckyPad"), CFrame.new(16, 0.5, -24))

	local jobX = { JobCashier = -15, JobBlender = -5, JobFetcher = 5, JobCleaner = 15 }
	for name, x in pairs(jobX) do
		movePart(workspace:FindFirstChild(name), CFrame.new(x, 3, -29.5))
	end

	local fruitRow = { -18, -12, -6, 0, 6, 12 }
	local leftFruit = { "Strawberry", "Banana", "Mango", "Blueberry", "Coconut", "Pineapple" }
	local rightFruit = { "Orange", "Kiwi", "Milk", "Lime", "Peach", "Raspberry" }
	for index, name in ipairs(leftFruit) do
		movePart(ingredientsFolder:FindFirstChild(name), CFrame.new(-25.5, 1.5, fruitRow[index]))
	end
	for index, name in ipairs(rightFruit) do
		movePart(ingredientsFolder:FindFirstChild(name), CFrame.new(25.5, 1.5, fruitRow[index]))
	end

	mapPart("PrepTable", Vector3.new(10, 2.5, 4), CFrame.new(0, 1.25, -6), Color3.fromRGB(178, 120, 86), Enum.Material.WoodPlanks)

	mapPart("ShopCeiling", Vector3.new(60, 0.5, 60), CFrame.new(0, 12.2, 0), Color3.fromRGB(247, 240, 227), Enum.Material.SmoothPlastic, false)
	for _, spot in ipairs({ Vector3.new(-16, 11.7, -12), Vector3.new(16, 11.7, -12), Vector3.new(-16, 11.7, 12), Vector3.new(16, 11.7, 12) }) do
		local panel = mapPart("CeilingLight", Vector3.new(6, 0.2, 3), CFrame.new(spot), Color3.fromRGB(255, 246, 214), Enum.Material.Neon, false)
		local light = Instance.new("PointLight")
		light.Color = Color3.fromRGB(255, 226, 180)
		light.Brightness = 1.1
		light.Range = 26
		light.Parent = panel
	end

	mapPart("StaffFloor", Vector3.new(54, 0.06, 27), CFrame.new(0, 0.56, -13.5), Color3.fromRGB(196, 214, 188), Enum.Material.Slate, false)
	mapPart("CustomerFloor", Vector3.new(54, 0.06, 26), CFrame.new(0, 0.56, 13), Color3.fromRGB(238, 214, 186), Enum.Material.WoodPlanks, false)

	mapPart("CounterFront", Vector3.new(20.4, 3.2, 0.4), CFrame.new(0, 1.9, 6.15), Color3.fromRGB(78, 125, 128), Enum.Material.SmoothPlastic, false)
	mapPart("CounterTop", Vector3.new(21, 0.1, 5), CFrame.new(0, 4.05, 4), Color3.fromRGB(235, 226, 208), Enum.Material.SmoothPlastic, false)

	for _, x in ipairs({ -12, 12 }) do
		mapPart("QueuePost", Vector3.new(0.6, 3.4, 0.6), CFrame.new(x, 1.7, 8), Color3.fromRGB(90, 78, 68), Enum.Material.Metal, false)
	end
	mapPart("QueueRope", Vector3.new(24, 0.16, 0.16), CFrame.new(0, 3.1, 8), Color3.fromRGB(212, 168, 92), Enum.Material.SmoothPlastic, false)

	for _, x in ipairs({ -22, 22 }) do
		mapPart("Bench", Vector3.new(8, 1, 3), CFrame.new(x, 0.9, 19), Color3.fromRGB(164, 108, 78), Enum.Material.WoodPlanks)
	end
	for _, spot in ipairs({ Vector3.new(-26, 0, 24), Vector3.new(26, 0, 24), Vector3.new(-26, 0, -24), Vector3.new(26, 0, -24) }) do
		mapPart("Planter", Vector3.new(3, 2, 3), CFrame.new(spot.X, 1, spot.Z), Color3.fromRGB(140, 96, 70), Enum.Material.Slate)
		mapPart("PlantLeaves", Vector3.new(2.4, 2.2, 2.4), CFrame.new(spot.X, 3, spot.Z), Color3.fromRGB(96, 158, 96), Enum.Material.Grass, false)
	end

	local sign = mapPart("ShopSign", Vector3.new(18, 3, 0.4), CFrame.new(0, 10, 29.5), Color3.fromRGB(42, 34, 29), Enum.Material.SmoothPlastic, false)
	local _, signLabel = makeBoard(sign, "ShopSignGui", UDim2.new(0, 380, 0, 110), Vector3.new(0, 0, -2))
	signLabel.TextScaled = true
	signLabel.Font = Enum.Font.GothamBold
	signLabel.TextColor3 = Color3.fromRGB(255, 214, 120)
	signLabel.Text = "SMOOTHIE SQUAD\nFresh fruit, made while you wait"
	shopSignLabel = signLabel

	local counterSign = mapPart("CounterSign", Vector3.new(12, 2, 0.3), CFrame.new(0, 7, 1.8), Color3.fromRGB(42, 34, 29), Enum.Material.SmoothPlastic, false)
	local _, counterText = makeBoard(counterSign, "StaffSignGui", UDim2.new(0, 260, 0, 70), Vector3.new(0, 0, -2))
	counterText.TextScaled = true
	counterText.Font = Enum.Font.GothamBold
	counterText.TextColor3 = Color3.fromRGB(150, 230, 200)
	counterText.Text = "STAFF SIDE\nTake orders here"

	-- Counter details: till, tip jar and an OPEN sign.
	mapPart("Till", Vector3.new(2, 1.4, 1.6), CFrame.new(7, 4.75, 4), Color3.fromRGB(52, 56, 62), Enum.Material.Metal, false)
	mapPart("TillScreen", Vector3.new(1.4, 0.7, 0.1), CFrame.new(7, 5.35, 4.85), Color3.fromRGB(150, 230, 200), Enum.Material.Neon, false)
	mapPart("TipJar", Vector3.new(1.4, 1.8, 1.4), CFrame.new(-7, 4.95, 4), Color3.fromRGB(220, 240, 245), Enum.Material.Glass, false)
	for index = 1, 6 do
		mapPart("TipCoin", Vector3.new(0.35, 0.1, 0.35), CFrame.new(-7 + (index % 3 - 1) * 0.35, 4.35 + math.floor((index - 1) / 3) * 0.2, 4), Color3.fromRGB(255, 201, 84), Enum.Material.Neon, false)
	end

	local openSign = mapPart("OpenSign", Vector3.new(4, 1.6, 0.2), CFrame.new(0, 8.5, 6.3), Color3.fromRGB(30, 26, 22), Enum.Material.SmoothPlastic, false)
	local _, openText = makeBoard(openSign, "OpenSignGui", UDim2.new(0, 180, 0, 80), Vector3.new(0, 0, -1.5))
	openText.TextScaled = true
	openText.Font = Enum.Font.GothamBold
	openText.TextColor3 = Color3.fromRGB(150, 255, 180)
	openText.Text = "OPEN"

	-- Back-wall shelves with jars either side of the job boards.
	for _, shelfX in ipairs({ -23, 23 }) do
		for level = 1, 2 do
			local y = 5 + level * 1.6
			mapPart("Shelf", Vector3.new(9, 0.25, 1.2), CFrame.new(shelfX, y, -29.2), Color3.fromRGB(150, 104, 74), Enum.Material.WoodPlanks, false)
			for jar = 1, 4 do
				local jarColor = Config.CUSTOMER_COLORS[(jar + level) % #Config.CUSTOMER_COLORS + 1]
				mapPart("Jar", Vector3.new(0.9, 1.1, 0.9), CFrame.new(shelfX - 3.3 + (jar - 1) * 2.2, y + 0.7, -29.2), jarColor, Enum.Material.Glass, false)
			end
		end
	end

	-- Front door frame and a rug in the customer area.
	for _, x in ipairs({ -5, 5 }) do
		mapPart("DoorFrame", Vector3.new(0.8, 9, 0.8), CFrame.new(x, 4.5, 28.6), Color3.fromRGB(120, 86, 64), Enum.Material.WoodPlanks, false)
	end
	mapPart("DoorFrameTop", Vector3.new(10.8, 0.8, 0.8), CFrame.new(0, 9.4, 28.6), Color3.fromRGB(120, 86, 64), Enum.Material.WoodPlanks, false)
	mapPart("Rug", Vector3.new(16, 0.05, 10), CFrame.new(0, 0.6, 15), Color3.fromRGB(188, 110, 120), Enum.Material.Fabric, false)

	-- Little wall panels so the room has some colour.
	for _, spot in ipairs({ Vector3.new(-29.5, 7, 6), Vector3.new(29.5, 7, 6) }) do
		mapPart("WallArt", Vector3.new(0.2, 3, 4), CFrame.new(spot), Color3.fromRGB(214, 160, 64), Enum.Material.SmoothPlastic, false)
	end

	-- Storefront glass and a street outside so the shop is not a sealed box.
	local frontWall = workspace:FindFirstChild("WallFront")
	if frontWall then
		frontWall.Transparency = 0.55
		frontWall.Material = Enum.Material.Glass
		frontWall.Color = Color3.fromRGB(185, 222, 235)
		frontWall.Reflectance = 0.12
	end
	for _, x in ipairs({ -20, -10, 0, 10, 20 }) do
		mapPart("WindowBar", Vector3.new(0.4, 12, 0.5), CFrame.new(x, 6, 29.4), Color3.fromRGB(120, 86, 64), Enum.Material.Metal, false)
	end
	mapPart("WindowBar", Vector3.new(60, 0.4, 0.5), CFrame.new(0, 3, 29.4), Color3.fromRGB(120, 86, 64), Enum.Material.Metal, false)
	mapPart("WindowBar", Vector3.new(60, 0.4, 0.5), CFrame.new(0, 9, 29.4), Color3.fromRGB(120, 86, 64), Enum.Material.Metal, false)

	mapPart("Street", Vector3.new(120, 1, 30), CFrame.new(0, -0.5, 46), Color3.fromRGB(92, 96, 102), Enum.Material.Asphalt, false)
	mapPart("Sidewalk", Vector3.new(120, 0.5, 8), CFrame.new(0, 0.24, 34), Color3.fromRGB(186, 180, 170), Enum.Material.Concrete, false)
	for _, x in ipairs({ -28, -14, 14, 28 }) do
		mapPart("TreeTrunk", Vector3.new(1.4, 6, 1.4), CFrame.new(x, 3, 40), Color3.fromRGB(120, 86, 64), Enum.Material.WoodPlanks, false)
		mapPart("TreeLeaves", Vector3.new(6, 5, 6), CFrame.new(x, 8, 40), Color3.fromRGB(96, 158, 96), Enum.Material.Grass, false)
	end
	for _, spot in ipairs({ Vector3.new(-34, 9, 54), Vector3.new(0, 12, 58), Vector3.new(34, 8, 54) }) do
		mapPart("Building", Vector3.new(18, spot.Y * 2, 14), CFrame.new(spot), Color3.fromRGB(196, 186, 172), Enum.Material.Concrete, false)
		mapPart("BuildingWindow", Vector3.new(0.2, 4, 10), CFrame.new(spot.X, spot.Y + 2, spot.Z - 7.1), Color3.fromRGB(150, 210, 235), Enum.Material.Glass, false)
	end
	pcall(function()
		local atmosphere = Lighting:FindFirstChildOfClass("Atmosphere")
		if not atmosphere then
			atmosphere = Instance.new("Atmosphere")
			atmosphere.Parent = Lighting
		end
		atmosphere.Density = 0.3
		atmosphere.Haze = 1.4
		atmosphere.Color = Color3.fromRGB(210, 226, 235)
		atmosphere.Decay = Color3.fromRGB(120, 130, 140)
	end)

	pcall(function()
		Lighting.Brightness = 2.6
		Lighting.ClockTime = 15.5
		Lighting.Ambient = Color3.fromRGB(140, 130, 122)
		Lighting.OutdoorAmbient = Color3.fromRGB(165, 155, 145)
	end)
end

buildMap()

local function clearShopDecor()
	local old = workspace:FindFirstChild("ShopDecor")
	if old then
		old:Destroy()
	end
end

local function decorPart(folder, name, size, cframe, color, material)
	local part = Instance.new("Part")
	part.Name = name
	part.Size = size
	part.CFrame = cframe
	part.Anchored = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.Color = color or Color3.fromRGB(220, 210, 195)
	part.Material = material or Enum.Material.SmoothPlastic
	part.Parent = folder
	return part
end

-- Each shop gets its own structural layout and decor so the rooms feel like different places.
local function resetShell()
	local ceiling = workspace:FindFirstChild("ShopCeiling")
	if ceiling then
		ceiling.Transparency = 0
		ceiling.Color = Color3.fromRGB(247, 240, 227)
	end
	local wall = workspace:FindFirstChild("WallFront")
	if wall then
		wall.Transparency = 0.55
		wall.Material = Enum.Material.Glass
		wall.Color = Color3.fromRGB(185, 222, 235)
	end
	pcall(function()
		Lighting.Brightness = 2.6
		Lighting.Ambient = Color3.fromRGB(140, 130, 122)
		Lighting.OutdoorAmbient = Color3.fromRGB(165, 155, 145)
	end)
end

local function buildShopDecor(shop)
	clearShopDecor()
	resetShell()
	local folder = Instance.new("Folder")
	folder.Name = "ShopDecor"
	folder.Parent = workspace
	local id = shop and shop.id or "hq"
	if id == "beach" then
		local ceiling = workspace:FindFirstChild("ShopCeiling")
		if ceiling then
			ceiling.Transparency = 1
		end
		decorPart(folder, "BeachSand", Vector3.new(54, 0.04, 24), CFrame.new(0, 0.64, 13), Color3.fromRGB(246, 224, 170), Enum.Material.Sand)
		decorPart(folder, "BeachDeck", Vector3.new(56, 0.12, 4), CFrame.new(0, 0.66, 3.5), Color3.fromRGB(164, 108, 78), Enum.Material.WoodPlanks)
		local awning = decorPart(folder, "BeachAwning", Vector3.new(22, 0.5, 9), CFrame.new(0, 6.4, 4) * CFrame.Angles(math.rad(-10), 0, 0), Color3.fromRGB(255, 150, 130), Enum.Material.Fabric)
		for stripe = -2, 2 do
			decorPart(folder, "BeachStripe", Vector3.new(3.4, 0.53, 9), awning.CFrame * CFrame.new(stripe * 4.2, 0.02, 0), Color3.fromRGB(245, 239, 224), Enum.Material.Fabric)
		end
		for _, x in ipairs({ -18, -9, 0, 9, 18 }) do
			local bulb = decorPart(folder, "StringLight", Vector3.new(0.5, 0.5, 0.5), CFrame.new(x, 7.6, 12), Color3.fromRGB(255, 230, 160), Enum.Material.Neon)
			bulb.Shape = Enum.PartType.Ball
		end
		for _, x in ipairs({ -26, -17 }) do
			decorPart(folder, "SurfRack", Vector3.new(9, 0.3, 0.4), CFrame.new(x, 5.2, -2), Color3.fromRGB(164, 108, 78), Enum.Material.WoodPlanks)
		end
		pcall(function()
			Lighting.Brightness = 3.1
			Lighting.Ambient = Color3.fromRGB(170, 190, 200)
			Lighting.OutdoorAmbient = Color3.fromRGB(190, 210, 225)
		end)
		for _, x in ipairs({ -20, 20 }) do
			decorPart(folder, "ParasolPole", Vector3.new(0.4, 7, 0.4), CFrame.new(x, 3.5, 23), Color3.fromRGB(235, 225, 205), Enum.Material.Wood)
			local canopy = decorPart(folder, "ParasolCanopy", Vector3.new(9, 0.6, 9), CFrame.new(x, 7.1, 23), x < 0 and Color3.fromRGB(255, 150, 130) or Color3.fromRGB(120, 210, 220))
			canopy.Material = Enum.Material.Fabric
		end
		for index, x in ipairs({ -24, 24 }) do
			decorPart(folder, "Surfboard", Vector3.new(0.6, 6, 2), CFrame.new(x, 3.4, 6) * CFrame.Angles(0, 0, math.rad(6)), index == 1 and Color3.fromRGB(255, 201, 84) or Color3.fromRGB(120, 210, 220))
		end
		for _, spot in ipairs({ Vector3.new(-8, 1, 18), Vector3.new(9, 1, 19) }) do
			local ball = decorPart(folder, "BeachBall", Vector3.new(1.6, 1.6, 1.6), CFrame.new(spot), Color3.fromRGB(255, 140, 120))
			ball.Shape = Enum.PartType.Ball
		end
	elseif id == "cosmic" then
		local ceiling = workspace:FindFirstChild("ShopCeiling")
		if ceiling then
			ceiling.Color = Color3.fromRGB(18, 14, 36)
			ceiling.Material = Enum.Material.Neon
		end
		decorPart(folder, "CosmicDais", Vector3.new(24, 0.5, 14), CFrame.new(0, 0.85, 4), Color3.fromRGB(70, 60, 120), Enum.Material.SmoothPlastic)
		local daisGlow = decorPart(folder, "CosmicDaisGlow", Vector3.new(24.6, 0.08, 14.6), CFrame.new(0, 0.62, 4), Color3.fromRGB(120, 210, 220), Enum.Material.Neon)
		daisGlow.Transparency = 0.2
		for _, x in ipairs({ -6, 6 }) do
			decorPart(folder, "PortalPillar", Vector3.new(1, 9, 1), CFrame.new(x, 4.5, -12), Color3.fromRGB(178, 158, 236), Enum.Material.Neon)
		end
		decorPart(folder, "PortalTop", Vector3.new(13, 1, 1), CFrame.new(0, 9, -12), Color3.fromRGB(120, 210, 220), Enum.Material.Neon)
		for _, z in ipairs({ -14, -6, 2, 10 }) do
			decorPart(folder, "CosmicGrid", Vector3.new(50, 0.02, 0.2), CFrame.new(0, 0.65, z), Color3.fromRGB(90, 80, 170), Enum.Material.Neon)
		end
		pcall(function()
			Lighting.Brightness = 1.4
			Lighting.Ambient = Color3.fromRGB(70, 60, 110)
			Lighting.OutdoorAmbient = Color3.fromRGB(90, 80, 130)
		end)
		local stars = {
			Vector3.new(-18, 11.2, -16), Vector3.new(-6, 11.4, -22), Vector3.new(10, 11.1, -14),
			Vector3.new(20, 11.3, 2), Vector3.new(-20, 11.2, 8), Vector3.new(2, 11.5, 12),
			Vector3.new(16, 11.2, 18), Vector3.new(-12, 11.3, 20),
		}
		for index, spot in ipairs(stars) do
			local star = decorPart(folder, "CosmicStar", Vector3.new(0.7, 0.7, 0.7), CFrame.new(spot), index % 2 == 0 and Color3.fromRGB(178, 158, 236) or Color3.fromRGB(120, 210, 220), Enum.Material.Neon)
			star.Shape = Enum.PartType.Ball
			local light = Instance.new("PointLight")
			light.Color = star.Color
			light.Brightness = 0.7
			light.Range = 8
			light.Parent = star
		end
		local planet = decorPart(folder, "CosmicPlanet", Vector3.new(6, 6, 6), CFrame.new(0, 10.5, 22), Color3.fromRGB(178, 158, 236), Enum.Material.Neon)
		planet.Shape = Enum.PartType.Ball
		for _, x in ipairs({ -10, 0, 10 }) do
			decorPart(folder, "CosmicMat", Vector3.new(8, 0.03, 3), CFrame.new(x, 0.63, 9), Color3.fromRGB(60, 50, 110), Enum.Material.Neon)
		end
	elseif id == "legend" then
		for _, x in ipairs({ -11, 11 }) do
			decorPart(folder, "HallPillar", Vector3.new(1.4, 9, 1.4), CFrame.new(x, 4.5, -2), Color3.fromRGB(212, 180, 120), Enum.Material.Marble)
			decorPart(folder, "HallPillar", Vector3.new(1.4, 9, 1.4), CFrame.new(x, 4.5, 20), Color3.fromRGB(212, 180, 120), Enum.Material.Marble)
		end
		for _, z in ipairs({ 2, -14 }) do
			decorPart(folder, "HallRail", Vector3.new(54, 0.4, 0.4), CFrame.new(0, 5.2, z), Color3.fromRGB(212, 168, 92), Enum.Material.Metal)
		end
		pcall(function()
			Lighting.Brightness = 2.1
			Lighting.Ambient = Color3.fromRGB(150, 120, 110)
			Lighting.OutdoorAmbient = Color3.fromRGB(150, 130, 120)
		end)
		decorPart(folder, "GoldRunner", Vector3.new(6, 0.04, 22), CFrame.new(0, 0.64, 6), Color3.fromRGB(150, 40, 60), Enum.Material.Fabric)
		for _, x in ipairs({ -10, 10 }) do
			decorPart(folder, "GoldPillar", Vector3.new(1, 8, 1), CFrame.new(x, 4, 25), Color3.fromRGB(255, 201, 84), Enum.Material.Metal)
			decorPart(folder, "GoldCap", Vector3.new(2, 0.6, 2), CFrame.new(x, 8.3, 25), Color3.fromRGB(232, 96, 166), Enum.Material.Neon)
		end
		local chandelier = decorPart(folder, "Chandelier", Vector3.new(5, 0.6, 5), CFrame.new(0, 9.6, 6), Color3.fromRGB(255, 214, 120), Enum.Material.Neon)
		local chandelierLight = Instance.new("PointLight")
		chandelierLight.Color = Color3.fromRGB(255, 214, 120)
		chandelierLight.Brightness = 1.4
		chandelierLight.Range = 26
		chandelierLight.Parent = chandelier
	end
end

local function applyShopTheme(shop)
	if not shop then
		return
	end
	local function recolor(name, color)
		local part = workspace:FindFirstChild(name)
		if part and color then
			part.Color = color
		end
	end
	recolor("CounterFront", shop.counter)
	recolor("StaffFloor", shop.staffFloor)
	recolor("CustomerFloor", shop.customerFloor)
	recolor("Rug", shop.rug)
	if shopSignLabel then
		shopSignLabel.Text = (shop.sign or shop.name) .. "\n" .. (shop.blurb or "")
	end
	pcall(function()
		Lighting.ClockTime = shop.sky or 15.5
	end)
	buildShopDecor(shop)
end

applyShopTheme(currentShop())

local recipeBoard, recipeLabel = makeBoard(recipeBoardPart, "RecipeBoardGui", UDim2.new(0, 380, 0, 320), Vector3.new(0, 0, 2))
recipeLabel.TextScaled = false
recipeLabel.TextSize = 13
recipeLabel.TextXAlignment = Enum.TextXAlignment.Left
recipeLabel.TextYAlignment = Enum.TextYAlignment.Top

local shiftBoard, shiftLabel = makeBoard(shiftBoardPart, "ShiftBoardGui", UDim2.new(0, 360, 0, 170), Vector3.new(0, 0, 2))
shiftLabel.TextScaled = false
shiftLabel.TextSize = 19

local leaderBoard, leaderLabel = makeBoard(achievementBoardPart, "LeaderBoardGui", UDim2.new(0, 320, 0, 220), Vector3.new(0, 0, 2))
leaderLabel.TextScaled = false
leaderLabel.TextSize = 15
leaderLabel.TextXAlignment = Enum.TextXAlignment.Left
leaderLabel.TextYAlignment = Enum.TextYAlignment.Top

local counterBoard, counterLabel = makeBoard(counter, "CounterBoard", UDim2.new(0, 220, 0, 80), Vector3.new(0, 4.5, 0))
counterLabel.TextScaled = false
counterLabel.TextSize = 16

local globalPart = Instance.new("Part")
globalPart.Name = "GlobalLeaderboard"
globalPart.Size = Vector3.new(10, 4, 0.5)
globalPart.CFrame = CFrame.new(-18, 8, -29.5)
globalPart.Anchored = true
globalPart.CanCollide = false
globalPart.CanQuery = false
globalPart.CanTouch = false
globalPart.Transparency = 1
globalPart.Parent = workspace
local globalBoard, globalLeaderLabel = makeBoard(globalPart, "GlobalBoardGui", UDim2.new(0, 320, 0, 200), Vector3.new(0, 0, 1))
globalLeaderLabel.TextScaled = false
globalLeaderLabel.TextSize = 14
globalLeaderLabel.TextXAlignment = Enum.TextXAlignment.Left
globalLeaderLabel.TextYAlignment = Enum.TextYAlignment.Top

local function updateBoards()
	local lines = {}
	for _, recipe in ipairs(Recipes.list) do
		table.insert(lines, recipe.name .. "  " .. Recipes.label(recipe) .. "  " .. fmtMoney(recipe.price))
	end
	local specialLine = special and ("Daily special: " .. special.name .. " pays double!") or "Daily special: picked when the shop opens"
	recipeLabel.Text = specialLine .. "\n\n" .. table.concat(lines, "\n")

	local seconds = math.max(0, math.ceil(phaseEndsAt - os.clock()))
	local minutes = math.floor(seconds / 60)
	local remainder = seconds % 60
	local extras = {}
	local shopName = currentShop() and currentShop().name
	if shopName then
		table.insert(extras, shopName)
	end
	if specialJob then
		table.insert(extras, "Job of shift: " .. specialJob .. " x2")
	end
	if rushActive() then
		table.insert(extras, "RUSH HOUR +25%")
	elseif phase == "SHIFT" then
		table.insert(extras, "Keep the queue moving")
	end
	shiftLabel.Text = string.format(
		"%s\n%d:%02d\nQueue %d/%d\n%s",
		Config.PHASE_LABELS[phase] or phase,
		minutes,
		remainder,
		#queue,
		maxQueue(),
		table.concat(extras, "  |  ")
	)

	if phase == "SHIFT" then
		counterLabel.Text = "Take an order\n" .. #queue .. " waiting"
	else
		counterLabel.Text = Config.PHASE_LABELS[phase] or phase
	end

	local ranked = Players:GetPlayers()
	table.sort(ranked, function(a, b)
		local cashA = playerState[a] and playerState[a].cash or 0
		local cashB = playerState[b] and playerState[b].cash or 0
		return cashA > cashB
	end)
	local boardLines = { "Top cash" }
	for index = 1, math.min(5, #ranked) do
		local player = ranked[index]
		local st = playerState[player]
		boardLines[index + 1] = index .. ". " .. player.Name .. "  " .. fmtMoney(st and st.cash or 0)
	end
	leaderLabel.Text = table.concat(boardLines, "\n")

	local globalLines = { "Global top cash" }
	if #globalTop == 0 then
		globalLines[2] = "Scores load in a moment"
	end
	for index = 1, math.min(10, #globalTop) do
		local entry = globalTop[index]
		globalLines[index + 1] = index .. ". " .. entry.name .. "  " .. fmtMoney(entry.cash)
	end
	globalLeaderLabel.Text = table.concat(globalLines, "\n")
end

local function setActiveShop(id)
	local shop = Config.SHOP_BY_ID[id]
	if not shop then
		return
	end
	activeShopId = id
	applyShopTheme(shop)
	updateBoards()
	for _, player in ipairs(Players:GetPlayers()) do
		local st = playerState[player]
		if st then
			st.shopId = id
			push(player)
		end
		notify(player, "Shop set to " .. shop.name .. ".", shop.accent or Color3.fromRGB(255, 214, 120))
	end
end

local function refreshGlobalTop()
	if not globalStore then
		globalTop = {}
		return
	end
	local ok, pages = pcall(function()
		return globalStore:GetSortedAsync(false, 10)
	end)
	if not ok or not pages then
		return
	end
	local pageOk, page = pcall(function()
		return pages:GetCurrentPage()
	end)
	if not pageOk or not page then
		return
	end
	local items = {}
	for _, entry in ipairs(page) do
		local id = tonumber(entry.key)
		local displayName = "Player " .. tostring(entry.key)
		if id then
			local nameOk, fetched = pcall(function()
				return Players:GetNameFromUserIdAsync(id)
			end)
			if nameOk and fetched then
				displayName = fetched
			end
		end
		table.insert(items, { name = displayName, cash = tonumber(entry.value) or 0 })
	end
	globalTop = items
	globalEvent:FireAllClients(items)
end

local function makePrompt(parent, name, actionText, objectText)
	local prompt = parent:FindFirstChild(name)
	if prompt then
		return prompt
	end
	prompt = Instance.new("ProximityPrompt")
	prompt.Name = name
	prompt.ActionText = actionText
	prompt.ObjectText = objectText
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 12
	prompt.RequiresLineOfSight = false
	prompt.Parent = parent
	return prompt
end

local applyCosmetics

local function addIngredient(player, ingredient)
	local st = playerState[player]
	if not st then
		return
	end
	if phase ~= "SHIFT" then
		notify(player, "The shop is closed. Wait for the next shift.")
		return
	end
	if not Recipes.isIngredient(ingredient) then
		return
	end
	if not st.order then
		notify(player, "Take an order first.")
		return
	end
	if #st.mix >= Config.MAX_MIX then
		notify(player, "The blender is full. Blend or clear it.")
		return
	end
	for _, item in ipairs(st.mix) do
		if item == ingredient then
			notify(player, "That fruit is already in the blender.")
			return
		end
	end
	local now = os.clock()
	if now - (st.lastAdd or 0) < 0.08 then
		return
	end
	st.lastAdd = now
	table.insert(st.mix, ingredient)
	push(player)
end

local function clearMix(player)
	local st = playerState[player]
	if not st then
		return
	end
	st.mix = {}
	push(player)
end

local function releaseCustomer(player)
	for _, record in ipairs(queue) do
		if record.assigned == player then
			record.assigned = nil
			refreshCustomer(record)
		end
	end
end

local function takeOrder(player)
	local st = playerState[player]
	if not st then
		return
	end
	if phase ~= "SHIFT" then
		notify(player, "The shop is closed. Wait for the next shift.")
		return
	end
	if st.order then
		notify(player, "Finish your current order first.")
		return
	end
	local record = nil
	for _, item in ipairs(queue) do
		if not item.assigned and not item.served then
			record = item
			break
		end
	end
	if not record then
		notify(player, "No customers are waiting yet.")
		return
	end
	record.assigned = player
	refreshCustomer(record)
	playSoundAt(counter, Config.SOUNDS.ui, 0.4, 1.1)
	st.order = {
		customerId = record.id,
		customer = record.name,
		recipe = record.recipe,
		price = record.recipe.price,
	}
	st.mix = {}
	if (st.upgrades.auto or 0) > 0 then
		local first = record.recipe.ingredients[1]
		if first then
			st.mix = { first }
		end
	end
	if st.job == "Cashier" then
		local fee = 3
		if st.job == specialJob then
			fee = fee * Config.JOB_OF_SHIFT_MULTIPLIER
		end
		st.cash = st.cash + fee
		st.shiftEarned = st.shiftEarned + fee
		notify(player, "Cashier bonus +" .. fmtMoney(fee), Color3.fromRGB(255, 214, 120))
	end
	notify(player, "Order: " .. record.recipe.name .. " for " .. record.name, Color3.fromRGB(150, 230, 200))
	push(player)
end

local function findCoopHelper(player)
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not root then
		return nil
	end
	for _, other in ipairs(Players:GetPlayers()) do
		if other ~= player and playerState[other] then
			local otherCharacter = other.Character
			local otherRoot = otherCharacter and otherCharacter:FindFirstChild("HumanoidRootPart")
			if otherRoot and (otherRoot.Position - root.Position).Magnitude <= Config.COOP_RANGE then
				return other
			end
		end
	end
	return nil
end

local function blend(player)
	local st = playerState[player]
	if not st then
		return
	end
	if phase ~= "SHIFT" then
		notify(player, "The shop is closed. Wait for the next shift.")
		return
	end
	if not st.order then
		notify(player, "Take an order first.")
		return
	end
	if #st.mix == 0 then
		notify(player, "Add some fruit first.")
		return
	end
	local now = os.clock()
	local cooldown = math.max(0.2, Config.BLEND_COOLDOWN * (1 - 0.18 * (st.upgrades.speed or 0)))
	if now - (st.lastBlend or 0) < cooldown then
		notify(player, "The blender is still spinning.")
		return
	end
	st.lastBlend = now
	playSoundAt(blender, Config.SOUNDS.blend, 0.6, 0.95)

	local originalMix = st.mix
	local made = Recipes.findByIngredients(st.mix)
	local perfect = made ~= nil and made.name == st.order.recipe.name
	local earned = 0
	local message = ""
	local specialHit = false

	if perfect then
		local record = findCustomer(st.order.customerId)
		local vip = record and record.vip or false
		local speedTip = 0
		if record then
			local ratio = math.clamp((record.patienceLeft or 0) / math.max(1, record.maxPatience or 1), 0, 1)
			local repFactor = 1 + ((st.reputation or 50) - 50) / 50 * Config.REP_TIP_BONUS
			if ratio > 0.4 then
				speedTip = math.floor(Config.SPEED_TIP_MAX * ratio * math.max(0.25, repFactor) + 0.5)
			end
		end
		local base = made.price
		if special and made.name == special.name then
			base = base * 2
			specialHit = true
			unlock(player, st, "special")
		end
		if vip then
			base = math.floor(base * Config.VIP_MULTIPLIER)
		end
		st.combo = st.combo + 1
		if st.combo > st.bestCombo then
			st.bestCombo = st.combo
		end
		local comboBonus = 10 + math.min(st.combo, 5) * 5
		earned = base + comboBonus + speedTip
		message = "Perfect! " .. made.name .. " +" .. fmtMoney(earned)
		if speedTip > 0 then
			message = message .. "  Speed tip +" .. fmtMoney(speedTip)
		end
		if vip then
			message = message .. "  VIP x" .. Config.VIP_MULTIPLIER
		end
		st.reputation = math.min(100, (st.reputation or Config.REPUTATION_START) + 1)
		if st.combo >= 3 then
			unlock(player, st, "combo3")
		end
		if st.combo >= 5 then
			unlock(player, st, "combo5")
		end
		st.served = st.served + 1
		st.perfects = st.perfects + 1
		st.shiftServed = st.shiftServed + 1
		st.shiftPerfects = st.shiftPerfects + 1
		if st.served >= 1 then
			unlock(player, st, "first")
		end
		if st.served >= 10 then
			unlock(player, st, "ten")
		end
		if st.served >= 50 then
			unlock(player, st, "fifty")
		end
		checkMilestones(player, st)
		if record then
			removeCustomer(record)
		end
		st.order = nil
		addXp(player, st, 12)
		juiceEvent:FireClient(player, "serve", st.combo)
		track(player, "serve_perfect")
	elseif made then
		earned = math.max(2, math.floor(made.price * 0.35))
		message = "That's a " .. made.name .. ". Wrong order, +" .. fmtMoney(earned)
		st.combo = 0
		addXp(player, st, 3)
	else
		earned = 2
		message = "Mystery Smoothie! +" .. fmtMoney(earned)
		st.combo = 0
		addXp(player, st, 2)
	end

	local tip = math.floor(earned * 0.08 * (st.upgrades.tip or 0))
	earned = earned + tip
	if st.job == "Blender" then
		local blenderBonus = 3
		if st.job == specialJob then
			blenderBonus = blenderBonus * Config.JOB_OF_SHIFT_MULTIPLIER
		end
		earned = earned + blenderBonus
	end

	local double = false
	if (st.luckyCharges or 0) > 0 then
		st.luckyCharges = st.luckyCharges - 1
		double = true
	elseif (st.upgrades.lucky or 0) > 0 and rng:NextNumber() < 0.06 * st.upgrades.lucky then
		double = true
	end
	if double then
		earned = earned * 2
		message = message .. " Lucky x2!"
		unlock(player, st, "lucky")
		juiceEvent:FireClient(player, "lucky")
		track(player, "lucky_double")
	end
	if rushActive() then
		earned = math.floor(earned * (1 + Config.RUSH_BONUS))
		message = message .. "  Rush +" .. math.floor(Config.RUSH_BONUS * 100) .. "%"
	end

	st.cash = st.cash + earned
	if phase == "SHIFT" then
		st.shiftEarned = st.shiftEarned + earned
	end
	floatCash(counter, earned, perfect and Color3.fromRGB(150, 230, 200) or Color3.fromRGB(235, 140, 120))

	if perfect then
		local helper = findCoopHelper(player)
		if helper then
			local helperState = playerState[helper]
			if helperState then
				helperState.cash = helperState.cash + Config.COOP_BONUS
				if phase == "SHIFT" then
					helperState.shiftEarned = helperState.shiftEarned + Config.COOP_BONUS
				end
				notify(helper, "Teamwork tip +" .. fmtMoney(Config.COOP_BONUS), Color3.fromRGB(150, 230, 200))
				push(helper)
				message = message .. " Team +" .. fmtMoney(Config.COOP_BONUS)
			end
		end
	end

	local servedMix = made and made.ingredients or originalMix
	st.mix = {}
	updateCup(servedMix)
	sparkles(blender)
	if perfect then
		playSoundAt(blender, Config.SOUNDS.cash, 0.5, 1.4)
	else
		playSoundAt(blender, Config.SOUNDS.wrong, 0.55, 0.85)
	end
	if specialHit then
		message = message .. " (daily special)"
	end
	maybeFinishTutorial(player, st)
	notify(player, message, Color3.fromRGB(150, 230, 200))
	push(player)
end

local function setJob(player, job)
	local st = playerState[player]
	if not st or type(job) ~= "string" then
		return
	end
	for _, info in ipairs(Config.JOBS) do
		if info.job == job then
			st.job = job
			notify(player, "You are now the " .. job .. ".", Color3.fromRGB(150, 230, 200))
			push(player)
			return
		end
	end
end

local function buyUpgrade(player, id)
	local st = playerState[player]
	if not st then
		return
	end
	local definition = Config.UPGRADE_BY_ID[id]
	if not definition then
		return
	end
	local level = st.upgrades[id] or 0
	if level >= definition.max then
		notify(player, "That upgrade is already maxed.")
		return
	end
	local cost = definition.costs[level + 1]
	if not cost then
		return
	end
	if st.cash < cost then
		notify(player, "You need " .. fmtMoney(cost) .. " for " .. definition.name .. ".")
		return
	end
	st.cash = st.cash - cost
	st.upgrades[id] = level + 1
	playSoundAt(counter, Config.SOUNDS.cash, 0.45, 1.2)
	notify(player, "Bought " .. definition.name .. "!", Color3.fromRGB(255, 214, 120))
	unlock(player, st, "spender")
	track(player, "buy_upgrade")
	maybeFinishTutorial(player, st)
	push(player)
	task.spawn(function()
		saveData(player, st)
	end)
end

local COSMETIC_PREFIX = "SmoothieCosmetic_"

local function clearCosmetics(character)
	for _, object in ipairs(character:GetDescendants()) do
		if object.Name:sub(1, #COSMETIC_PREFIX) == COSMETIC_PREFIX then
			object:Destroy()
		end
	end
end

applyCosmetics = function(player)
	local st = playerState[player]
	local character = player.Character
	if not st or not character then
		return
	end
	clearCosmetics(character)

	local root = character:FindFirstChild("HumanoidRootPart")
	local head = character:FindFirstChild("Head")

	local aura = Config.COSMETIC_BY_ID[st.equipped.Aura]
	if root and aura and aura.color then
		local emitter = Instance.new("ParticleEmitter")
		emitter.Name = COSMETIC_PREFIX .. "Aura"
		emitter.Texture = "rbxasset://textures/particles/sparkles_main.dds"
		emitter.Rate = 14
		emitter.Lifetime = NumberRange.new(0.5, 1)
		emitter.Speed = NumberRange.new(0.5, 1.5)
		emitter.SpreadAngle = Vector2.new(180, 180)
		emitter.Size = NumberSequence.new(0.25, 0)
		emitter.Color = ColorSequence.new(aura.color)
		emitter.LightEmission = 0.6
		emitter.Parent = root

		local light = Instance.new("PointLight")
		light.Name = COSMETIC_PREFIX .. "AuraLight"
		light.Color = aura.color
		light.Brightness = 0.8
		light.Range = 6
		light.Parent = root
	end

	local trail = Config.COSMETIC_BY_ID[st.equipped.Trail]
	if root and trail and trail.color then
		local attachmentA = Instance.new("Attachment")
		attachmentA.Name = COSMETIC_PREFIX .. "TrailA"
		attachmentA.Position = Vector3.new(0, 0.6, 0.6)
		attachmentA.Parent = root
		local attachmentB = Instance.new("Attachment")
		attachmentB.Name = COSMETIC_PREFIX .. "TrailB"
		attachmentB.Position = Vector3.new(0, -0.6, -0.6)
		attachmentB.Parent = root
		local ribbon = Instance.new("Trail")
		ribbon.Name = COSMETIC_PREFIX .. "Trail"
		ribbon.Attachment0 = attachmentA
		ribbon.Attachment1 = attachmentB
		ribbon.Color = ColorSequence.new(trail.color)
		ribbon.Lifetime = 0.45
		ribbon.Transparency = NumberSequence.new(0.2, 1)
		ribbon.Parent = root
	end

	local hat = Config.COSMETIC_BY_ID[st.equipped.Hat]
	if head and hat and hat.color then
		local hatPart = Instance.new("Part")
		hatPart.Name = COSMETIC_PREFIX .. "Hat"
		hatPart.Size = Vector3.new(1.8, 0.9, 1.8)
		hatPart.Color = hat.color
		hatPart.Material = Enum.Material.SmoothPlastic
		hatPart.CanCollide = false
		hatPart.CanQuery = false
		hatPart.CanTouch = false
		hatPart.Massless = true
		hatPart.TopSurface = Enum.SurfaceType.Smooth
		hatPart.BottomSurface = Enum.SurfaceType.Smooth
		hatPart.CFrame = head.CFrame * CFrame.new(0, head.Size.Y / 2 + 0.35, 0)
		hatPart.Parent = character
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = head
		weld.Part1 = hatPart
		weld.Parent = hatPart
	end
end

local function equipCosmetic(player, st, id)
	local cosmetic = Config.COSMETIC_BY_ID[id]
	if not cosmetic or not st.owned[id] then
		return
	end
	st.equipped[cosmetic.category] = id
	applyCosmetics(player)
	notify(player, "Wearing " .. cosmetic.name, Color3.fromRGB(150, 230, 200))
	push(player)
	task.spawn(function()
		saveData(player, st)
	end)
end

local function buyCosmetic(player, id)
	local st = playerState[player]
	if not st then
		return
	end
	local cosmetic = Config.COSMETIC_BY_ID[id]
	if not cosmetic then
		return
	end
	if st.owned[id] then
		equipCosmetic(player, st, id)
		return
	end
	if cosmetic.cost > 0 and st.cash < cosmetic.cost then
		notify(player, "You need " .. fmtMoney(cosmetic.cost) .. " for " .. cosmetic.name .. ".")
		return
	end
	st.cash = st.cash - cosmetic.cost
	st.owned[id] = true
	playSoundAt(counter, Config.SOUNDS.cash, 0.45, 1.35)
	equipCosmetic(player, st, id)
	track(player, "buy_cosmetic")
end

local function spawnSpill()
	local spill = Instance.new("Part")
	spill.Name = "Spill"
	spill.Shape = Enum.PartType.Cylinder
	spill.Size = Vector3.new(0.24, 4, 4)
	spill.CFrame = CFrame.new(rng:NextNumber(-20, 20), 0.55, rng:NextNumber(-20, 0)) * CFrame.Angles(0, 0, math.rad(90))
	spill.Anchored = true
	spill.CanCollide = false
	spill.CanQuery = false
	spill.CanTouch = false
	spill.Color = Color3.fromRGB(120, 70, 40)
	spill.Material = Enum.Material.Slate
	spill.Transparency = 0.05
	spill.Parent = workspace

	local prompt = makePrompt(spill, "Clean", "Clean Spill", "Spill")
	prompt.MaxActivationDistance = 10
	prompt.Triggered:Connect(function(player)
		local st = playerState[player]
		if not st or phase ~= "SHIFT" then
			return
		end
		local pay = st.job == "Cleaner" and 8 or 3
		if st.job == specialJob then
			pay = pay * Config.JOB_OF_SHIFT_MULTIPLIER
		end
		st.cash = st.cash + pay
		st.shiftEarned = st.shiftEarned + pay
		if st.job == "Cleaner" then
			unlock(player, st, "spotless")
		end
		notify(player, "Cleaned up +" .. fmtMoney(pay), Color3.fromRGB(150, 230, 200))
		push(player)
		for index, item in ipairs(spillList) do
			if item == spill then
				table.remove(spillList, index)
				break
			end
		end
		spill:Destroy()
	end)

	table.insert(spillList, spill)
end

local function clearSpills()
	for _, spill in ipairs(spillList) do
		if spill then
			spill:Destroy()
		end
	end
	spillList = {}
end

local function setPhase(newPhase, duration)
	phase = newPhase
	phaseEndsAt = os.clock() + duration

	if newPhase == "PREP" then
		special = nil
		specialJob = nil
		rushUntil = 0
		clearCustomers()
		clearSpills()
	elseif newPhase == "SHIFT" then
		special = Recipes.random(rng, shopTierCap())
		specialJob = Config.JOBS[rng:NextInteger(1, #Config.JOBS)].job
		rushUntil = 0
		spawnTimer = 2
		for _, st in pairs(playerState) do
			st.shiftEarned = 0
			st.shiftServed = 0
			st.shiftPerfects = 0
			st.shiftMissed = 0
			st.combo = 0
			st.mix = {}
			st.order = nil
			st.lastShift = nil
		end
		updateCup({})
		spawnCustomer()
		spawnCustomer()
		broadcast("The shop is open! Take orders at the counter.", Color3.fromRGB(150, 230, 200))
		broadcast("Job of the shift: " .. specialJob .. " pays double!", Color3.fromRGB(255, 214, 120))
		task.delay(Config.RUSH_DELAY, function()
			if phase == "SHIFT" then
				rushUntil = os.clock() + Config.RUSH_TIME
				broadcast("Rush hour! The queue is filling and tips are up 25%.", Color3.fromRGB(255, 214, 120))
				playSoundAt(counter, Config.SOUNDS.ui, 0.5, 0.85)
				juiceEvent:FireAllClients("rush")
			end
		end)
	elseif newPhase == "RESULTS" then
		specialJob = nil
		rushUntil = 0
		clearCustomers()
		clearSpills()
		for player, st in pairs(playerState) do
			st.shifts = st.shifts + 1
			local goal = shiftGoal(st)
			local goalMet = st.shiftPerfects >= goal
			if goalMet then
				st.cash = st.cash + Config.SHIFT_GOAL_BONUS
				st.shiftEarned = st.shiftEarned + Config.SHIFT_GOAL_BONUS
				notify(player, "Shift goal met! +" .. fmtMoney(Config.SHIFT_GOAL_BONUS), Color3.fromRGB(255, 214, 120))
			end
			if st.shiftEarned > st.bestShift then
				st.bestShift = st.shiftEarned
			end
			local stars = 0
			if st.shiftPerfects >= Config.STAR_PERFECTS[2] and st.shiftMissed == 0 then
				stars = 3
			elseif st.shiftPerfects >= Config.STAR_PERFECTS[1] and st.shiftMissed <= 1 then
				stars = 2
			elseif st.shiftPerfects >= 1 then
				stars = 1
			end
			if stars > (st.bestStars or 0) then
				st.bestStars = stars
			end
			st.shopStars = st.shopStars or {}
			local beforeStars = st.careerStars or 0
			local shopKey = st.shopId or activeShopId
			st.shopStars[shopKey] = math.max(st.shopStars[shopKey] or 0, stars)
			local career = 0
			for _, value in pairs(st.shopStars) do
				career = career + value
			end
			st.careerStars = career
			if career > beforeStars then
				for _, shop in ipairs(Config.SHOPS) do
					if shop.unlockStars > beforeStars and shop.unlockStars <= career then
						notify(player, "New shop unlocked: " .. shop.name .. ".", shop.accent or Color3.fromRGB(255, 214, 120))
					end
				end
			end
			st.lastShift = {
				earned = st.shiftEarned,
				served = st.shiftServed,
				perfects = st.shiftPerfects,
				missed = st.shiftMissed,
				stars = stars,
				goal = goal,
				goalMet = goalMet,
				best = st.bestShift,
				shop = shopKey,
			}
			st.mix = {}
			st.order = nil
			track(player, "shift_end")
			saveData(player, st)
			push(player)
		end
		updateCup({})
		broadcast("Shift over! Count up your cash.", Color3.fromRGB(255, 214, 120))
	end

	updateBoards()
	for _, player in ipairs(Players:GetPlayers()) do
		push(player)
	end
end

local function setupPlayer(player)
	if playerState[player] then
		return
	end
	local st = newState(nil)
	playerState[player] = st
	ensureLeaderstats(player)

	local function onCharacter(character)
		task.spawn(function()
			character:WaitForChild("HumanoidRootPart", 10)
			applyCosmetics(player)
		end)
	end
	player.CharacterAdded:Connect(onCharacter)
	if player.Character then
		onCharacter(player.Character)
	end

	task.spawn(function()
		local data = loadData(player)
		if not player.Parent then
			return
		end
		if data then
			local loaded = newState(data)
			loaded.loaded = true
			playerState[player] = loaded
		else
			st.loaded = true
		end
		applyCosmetics(player)
		push(player)
		applyDailyBonus(player, playerState[player])
		track(player, "join")
		globalEvent:FireClient(player, globalTop)
		task.delay(1.5, function()
			if player.Parent and playerState[player] then
				notify(player, "Welcome to Smoothie Squad!", Color3.fromRGB(255, 214, 120))
				notify(player, "Take an order at the counter, then blend it.", Color3.fromRGB(245, 239, 224))
			end
		end)
	end)
end

Players.PlayerAdded:Connect(setupPlayer)
for _, player in ipairs(Players:GetPlayers()) do
	setupPlayer(player)
end

Players.PlayerRemoving:Connect(function(player)
	local st = playerState[player]
	if st then
		releaseCustomer(player)
		saveData(player, st)
		playerState[player] = nil
	end
end)

game:BindToClose(function()
	for player, st in pairs(playerState) do
		saveData(player, st)
	end
	task.wait(1)
end)

takeEvent.OnServerEvent:Connect(takeOrder)
addEvent.OnServerEvent:Connect(function(player, ingredient)
	addIngredient(player, ingredient)
end)
clearEvent.OnServerEvent:Connect(clearMix)
blendEvent.OnServerEvent:Connect(blend)
buyEvent.OnServerEvent:Connect(function(player, id)
	buyUpgrade(player, id)
end)
cosmeticEvent.OnServerEvent:Connect(function(player, id)
	buyCosmetic(player, id)
end)
globalRequest.OnServerEvent:Connect(function(player)
	globalEvent:FireClient(player, globalTop)
end)
tutorialDoneEvent.OnServerEvent:Connect(function(player)
	local st = playerState[player]
	if not st or st.tutorialDone then
		return
	end
	st.tutorialDone = true
	notify(player, "Tutorial complete! You know the loop.", Color3.fromRGB(150, 230, 200))
	push(player)
	task.spawn(function()
		saveData(player, st)
	end)
end)
tutorialResetEvent.OnServerEvent:Connect(function(player)
	local st = playerState[player]
	if not st then
		return
	end
	st.tutorialDone = false
	notify(player, "Tutorial restarted. Follow the gold hint.", Color3.fromRGB(255, 214, 120))
	push(player)
	task.spawn(function()
		saveData(player, st)
	end)
end)
setJobEvent.OnServerEvent:Connect(function(player, job)
	setJob(player, job)
end)
startShiftEvent.OnServerEvent:Connect(function(player)
	if not playerState[player] then
		return
	end
	if phase == "PREP" then
		setPhase("SHIFT", Config.SHIFT_TIME)
	end
end)
selectShopEvent.OnServerEvent:Connect(function(player, id)
	local st = playerState[player]
	if not st or type(id) ~= "string" then
		return
	end
	local shop = Config.SHOP_BY_ID[id]
	if not shop then
		return
	end
	if phase ~= "PREP" then
		notify(player, "Pick a new shop during Get ready, before the shift starts.", Color3.fromRGB(235, 190, 90))
		return
	end
	if (st.careerStars or 0) < shop.unlockStars then
		notify(player, "Earn " .. shop.unlockStars .. " stars to unlock " .. shop.name .. ".", Color3.fromRGB(235, 190, 90))
		return
	end
	setActiveShop(id)
end)
padSignal.Event:Connect(function(player, action)
	local st = playerState[player]
	if not st then
		return
	end
	if action == "OpenShop" then
		openShopEvent:FireClient(player)
	elseif action == "LuckyPad" then
		if st.cash < Config.LUCKY_PAD_COST then
			notify(player, "The Lucky Blend costs " .. fmtMoney(Config.LUCKY_PAD_COST) .. ".")
			return
		end
		st.cash = st.cash - Config.LUCKY_PAD_COST
		st.luckyCharges = st.luckyCharges + 1
		notify(player, "Lucky Blend ready! Your next smoothie pays double.", Color3.fromRGB(255, 214, 120))
		push(player)
	end
end)

buildCup()
updateCup({})
updateBoards()
setPhase("PREP", Config.PREP_TIME)

for _, station in ipairs(ingredientsFolder:GetChildren()) do
	if station:IsA("BasePart") then
		local ingredient = station.Name
		if Recipes.isIngredient(ingredient) then
			local color = Config.INGREDIENT_COLORS[ingredient] or Color3.fromRGB(255, 255, 255)
			if not station:FindFirstChild("FruitProp") then
				local fruit = Instance.new("Part")
				fruit.Name = "FruitProp"
				fruit.Shape = Enum.PartType.Ball
				fruit.Size = Vector3.new(1.4, 1.4, 1.4)
				fruit.CFrame = station.CFrame * CFrame.new(0, 1.6, 0)
				fruit.Anchored = true
				fruit.CanCollide = false
				fruit.CanQuery = false
				fruit.CanTouch = false
				fruit.Color = color
				fruit.Material = Enum.Material.SmoothPlastic
				fruit.Parent = station
			end
			if not station:FindFirstChild("FruitLabel") then
				local gui = Instance.new("BillboardGui")
				gui.Name = "FruitLabel"
				gui.Size = UDim2.new(0, 120, 0, 36)
				gui.StudsOffset = Vector3.new(0, 2.6, 0)
				gui.AlwaysOnTop = true
				gui.MaxDistance = 60
				gui.Parent = station
				local text = Instance.new("TextLabel")
				text.Name = "Text"
				text.Size = UDim2.new(1, 0, 1, 0)
				text.BackgroundTransparency = 0.3
				text.BackgroundColor3 = Color3.fromRGB(30, 25, 22)
				text.TextColor3 = Color3.fromRGB(245, 239, 224)
				text.Font = Enum.Font.GothamBold
				text.TextScaled = true
				text.Text = ingredient
				text.Parent = gui
				local corner = Instance.new("UICorner")
				corner.CornerRadius = UDim.new(0, 8)
				corner.Parent = text
			end
			local prompt = makePrompt(station, "Add", "Add " .. ingredient, ingredient)
			prompt.Triggered:Connect(function(player)
				addIngredient(player, ingredient)
			end)
		end
	end
end

local takePrompt = makePrompt(counter, "TakeOrder", "Take Order", "Counter")
takePrompt.Triggered:Connect(takeOrder)

local blendPrompt = makePrompt(blender, "Blend", "Blend Smoothie", "Blender")
blendPrompt.Triggered:Connect(blend)

local clearPrompt = makePrompt(blender, "Clear", "Clear Blender", "Blender")
clearPrompt.Triggered:Connect(clearMix)

for _, info in ipairs(Config.JOBS) do
	local plaque = workspace:FindFirstChild(info.part)
	if plaque then
		local board, label = makeBoard(plaque, "JobBoard", UDim2.new(0, 180, 0, 64), Vector3.new(0, 0, 2))
		label.TextScaled = true
		label.Text = info.job .. "\n" .. info.blurb
		local prompt = makePrompt(plaque, "TakeJob", "Work as " .. info.job, info.job)
		prompt.Triggered:Connect(function(player)
			setJob(player, info.job)
		end)
	end
end

local restockPrompt = makePrompt(crate, "Restock", "Restock Fruit", "Crate")
restockPrompt.Triggered:Connect(function(player)
	local st = playerState[player]
	if not st then
		return
	end
	if os.clock() < (st.restockReadyAt or 0) then
		notify(player, "The crate is already full.")
		return
	end
	st.restockReadyAt = os.clock() + 8
	local pay = st.job == "Fruit Fetcher" and 8 or 3
	if st.job == specialJob then
		pay = pay * Config.JOB_OF_SHIFT_MULTIPLIER
	end
	st.cash = st.cash + pay
	if phase == "SHIFT" then
		st.shiftEarned = st.shiftEarned + pay
	end
	unlock(player, st, "restocker")
	sparkles(crate)
	notify(player, "Restocked +" .. fmtMoney(pay), Color3.fromRGB(150, 230, 200))
	push(player)
end)

task.spawn(function()
	while true do
		while #Players:GetPlayers() == 0 do
			task.wait(1)
		end
		setPhase("PREP", Config.PREP_TIME)
		task.wait(Config.PREP_TIME)
		if #Players:GetPlayers() > 0 then
			setPhase("SHIFT", Config.SHIFT_TIME)
			task.wait(Config.SHIFT_TIME)
			setPhase("RESULTS", Config.RESULTS_TIME)
			task.wait(Config.RESULTS_TIME)
		end
	end
end)

task.spawn(function()
	while true do
		task.wait(1)
		if phase == "SHIFT" then
			spawnTimer = spawnTimer - 1
			if spawnTimer <= 0 and #queue < maxQueue() then
				spawnCustomer()
				spawnTimer = spawnInterval()
			end
			for index = #queue, 1, -1 do
				local record = queue[index]
				if record and not record.served and not record.angry then
					record.patienceLeft = math.max(0, (record.patienceLeft or Config.CUSTOMER_PATIENCE) - 1)
					refreshCustomer(record)
					if record.patienceLeft <= 0 then
						angryLeave(record)
					end
				end
			end
		end
	end
end)

task.spawn(function()
	while true do
		task.wait(14)
		if phase == "SHIFT" and #spillList < 3 then
			spawnSpill()
		end
	end
end)

task.spawn(function()
	while true do
		task.wait(1)
		updateBoards()
	end
end)

task.spawn(function()
	task.wait(5)
	refreshGlobalTop()
	while true do
		task.wait(60)
		refreshGlobalTop()
	end
end)

task.spawn(function()
	while true do
		task.wait(0.5)
		for _, player in ipairs(Players:GetPlayers()) do
			local st = playerState[player]
			if st then
				local leaderstats = player:FindFirstChild("leaderstats")
				if leaderstats then
					local cash = leaderstats:FindFirstChild("Cash")
					if cash then
						cash.Value = st.cash
					end
					local served = leaderstats:FindFirstChild("Served")
					if served then
						served.Value = st.served
					end
					local level = leaderstats:FindFirstChild("Level")
					if level then
						level.Value = st.level
					end
				end
				stateEvent:FireClient(player, publicState(st))
			end
		end
	end
end)

task.spawn(function()
	while true do
		task.wait(Config.SAVE_INTERVAL)
		for player, st in pairs(playerState) do
			saveData(player, st)
		end
	end
end)
