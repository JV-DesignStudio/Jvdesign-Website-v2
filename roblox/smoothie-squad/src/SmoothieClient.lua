-- Smoothie Squad client HUD. Everything here is built in code so the place stays easy to share.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local ContextActionService = game:GetService("ContextActionService")
local UserInputService = game:GetService("UserInputService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local Config = require(ReplicatedStorage:WaitForChild("GameConfig"))
local Recipes = require(ReplicatedStorage:WaitForChild("SmoothieRecipes"))
local remotes = ReplicatedStorage:WaitForChild("SmoothieRemotes")
local stateEvent = remotes:WaitForChild("State")
local notifyEvent = remotes:WaitForChild("Notify")
local openShopEvent = remotes:WaitForChild("OpenShop")
local takeEvent = remotes:WaitForChild("TakeOrder")
local clearEvent = remotes:WaitForChild("Clear")
local blendEvent = remotes:WaitForChild("Blend")
local buyEvent = remotes:WaitForChild("BuyUpgrade")
local cosmeticEvent = remotes:WaitForChild("BuyCosmetic")
local globalEvent = remotes:WaitForChild("Global")
local globalRequest = remotes:WaitForChild("RequestGlobal")
local tutorialDoneEvent = remotes:WaitForChild("TutorialDone")
local tutorialResetEvent = remotes:WaitForChild("TutorialReset")
local setJobEvent = remotes:WaitForChild("SetJob")
local startShiftEvent = remotes:WaitForChild("StartShift")
local juiceEvent = remotes:WaitForChild("Juice")
local selectShopEvent = remotes:WaitForChild("SelectShop")

local CREAM = Color3.fromRGB(245, 239, 224)
local CREAM_DIM = Color3.fromRGB(196, 186, 170)
local DARK = Color3.fromRGB(30, 24, 20)
local PANEL = Color3.fromRGB(42, 34, 29)
local PANEL_DARK = Color3.fromRGB(24, 19, 16)
local MINT = Color3.fromRGB(112, 163, 167)
local MINT_BRIGHT = Color3.fromRGB(150, 230, 200)
local GOLD = Color3.fromRGB(214, 160, 64)
local ROSE = Color3.fromRGB(188, 71, 73)

local sfxGroup = ReplicatedStorage:WaitForChild("SmoothieSFX")
local musicGroup = ReplicatedStorage:WaitForChild("SmoothieMusic")
local sfxOn = true
local globalTop = {}

local function playClick(pitch)
	if not sfxOn then
		return
	end
	local sound = Instance.new("Sound")
	sound.SoundId = Config.SOUNDS.ui
	sound.Volume = Config.SFX_VOLUME * 0.45
	sound.PlaybackSpeed = pitch or 1
	sound.SoundGroup = sfxGroup
	sound.Parent = SoundService
	sound:Play()
	task.delay(2, function()
		if sound then
			sound:Destroy()
		end
	end)
end

local function corner(parent, radius)
	local instance = Instance.new("UICorner")
	instance.CornerRadius = UDim.new(0, radius or 10)
	instance.Parent = parent
	return instance
end

local function stroke(parent, color, thickness)
	local instance = Instance.new("UIStroke")
	instance.Color = color or MINT
	instance.Thickness = thickness or 1.5
	instance.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	instance.Parent = parent
	return instance
end

local function makeLabel(parent, text, size, position, font, textSize, color)
	local label = Instance.new("TextLabel")
	label.BackgroundTransparency = 1
	label.TextColor3 = color or CREAM
	label.Font = font or Enum.Font.Gotham
	label.TextSize = textSize or 16
	label.Text = text or ""
	label.Size = size
	label.Position = position or UDim2.new(0, 0, 0, 0)
	label.TextXAlignment = Enum.TextXAlignment.Left
	label.TextYAlignment = Enum.TextYAlignment.Center
	label.Parent = parent
	return label
end

local function makeButton(parent, text, size, position, color)
	local button = Instance.new("TextButton")
	button.BackgroundColor3 = color or MINT
	button.TextColor3 = Color3.fromRGB(255, 255, 255)
	button.Font = Enum.Font.GothamBold
	button.TextSize = 17
	button.Text = text or ""
	button.Size = size
	button.Position = position or UDim2.new(0, 0, 0, 0)
	button.BorderSizePixel = 0
	button.AutoButtonColor = true
	button.Parent = parent
	corner(button, 10)
	button.Activated:Connect(function()
		playClick(1)
	end)
	return button
end

local function fmtMoney(value)
	local text = tostring(math.floor(value or 0))
	local trimmed
	repeat
		text, trimmed = text:gsub("^(-?%d+)(%d%d%d)", "%1,%2")
	until trimmed == 0
	return "$" .. text
end

local function formatTime(seconds)
	local total = math.max(0, math.ceil(seconds or 0))
	return string.format("%d:%02d", math.floor(total / 60), total % 60)
end

local function hex(color)
	return string.format("#%02X%02X%02X", math.floor(color.R * 255 + 0.5), math.floor(color.G * 255 + 0.5), math.floor(color.B * 255 + 0.5))
end

local function richIngredients(mix)
	local parts = {}
	for _, ingredient in ipairs(mix) do
		local color = Config.INGREDIENT_COLORS[ingredient] or CREAM
		table.insert(parts, '<font color="' .. hex(color) .. '">' .. ingredient .. "</font>")
	end
	return table.concat(parts, " + ")
end

local gui = Instance.new("ScreenGui")
gui.Name = "SmoothieHud"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = true
gui.DisplayOrder = 20
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
pcall(function()
	gui.ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets
end)
gui.Parent = playerGui

local flashFrame = Instance.new("Frame")
flashFrame.Name = "FlashFrame"
flashFrame.Size = UDim2.new(1, 0, 1, 0)
flashFrame.BackgroundColor3 = MINT_BRIGHT
flashFrame.BackgroundTransparency = 1
flashFrame.BorderSizePixel = 0
flashFrame.ZIndex = 0
flashFrame.Active = false
flashFrame.Parent = gui

local topBar = Instance.new("Frame")
topBar.Name = "TopBar"
topBar.Size = UDim2.new(1, 0, 0, 54)
topBar.BackgroundColor3 = DARK
topBar.BackgroundTransparency = 0.1
topBar.BorderSizePixel = 0
topBar.Parent = gui

local function topSlot(x, width)
	local slot = Instance.new("Frame")
	slot.Position = UDim2.new(x, 6, 0, 7)
	slot.Size = UDim2.new(width, -12, 0, 40)
	slot.BackgroundColor3 = PANEL
	slot.BorderSizePixel = 0
	slot.Parent = topBar
	corner(slot, 9)
	stroke(slot, Color3.fromRGB(70, 58, 50), 1)
	return slot
end

local cashSlot = topSlot(0, 0.21)
local cashLabel = makeLabel(cashSlot, "Cash $0", UDim2.new(1, -12, 1, 0), UDim2.new(0, 6, 0, 0), Enum.Font.GothamBold, 20, GOLD)
cashLabel.TextScaled = true

local levelSlot = topSlot(0.21, 0.23)
local levelLabel = makeLabel(levelSlot, "Lv 1", UDim2.new(1, -12, 0, 22), UDim2.new(0, 6, 0, 1), Enum.Font.GothamBold, 15, CREAM)
levelLabel.TextScaled = true
local xpBack = Instance.new("Frame")
xpBack.BackgroundColor3 = PANEL_DARK
xpBack.BorderSizePixel = 0
xpBack.Position = UDim2.new(0, 8, 1, -12)
xpBack.Size = UDim2.new(1, -16, 0, 6)
xpBack.Parent = levelSlot
corner(xpBack, 3)
local xpFill = Instance.new("Frame")
xpFill.BackgroundColor3 = MINT_BRIGHT
xpFill.BorderSizePixel = 0
xpFill.Size = UDim2.new(0, 0, 1, 0)
xpFill.Parent = xpBack
corner(xpFill, 3)

local phaseSlot = topSlot(0.44, 0.26)
local phaseLabel = makeLabel(phaseSlot, "Get ready  0:25", UDim2.new(1, -12, 1, 0), UDim2.new(0, 6, 0, 0), Enum.Font.GothamBold, 18, CREAM)
phaseLabel.TextScaled = true
phaseLabel.TextXAlignment = Enum.TextXAlignment.Center

local queueSlot = topSlot(0.70, 0.14)
local queueLabel = makeLabel(queueSlot, "Queue 0/5", UDim2.new(1, -10, 1, 0), UDim2.new(0, 5, 0, 0), Enum.Font.GothamBold, 15, MINT_BRIGHT)
queueLabel.TextScaled = true
queueLabel.TextXAlignment = Enum.TextXAlignment.Center

local trophySlot = topSlot(0.84, 0.16)
local trophyLabel = makeLabel(trophySlot, "Trophies 0/12", UDim2.new(1, -10, 1, 0), UDim2.new(0, 5, 0, 0), Enum.Font.GothamBold, 15, GOLD)
trophyLabel.TextScaled = true
trophyLabel.TextXAlignment = Enum.TextXAlignment.Center

local jobFrame = Instance.new("Frame")
jobFrame.Position = UDim2.new(0, 10, 0, 60)
jobFrame.Size = UDim2.new(0.34, -12, 0, 28)
jobFrame.BackgroundColor3 = DARK
jobFrame.BackgroundTransparency = 0.1
jobFrame.BorderSizePixel = 0
jobFrame.Parent = gui
corner(jobFrame, 8)
local jobLabel = makeLabel(jobFrame, "Job: Cashier", UDim2.new(0.62, -10, 1, 0), UDim2.new(0, 7, 0, 0), Enum.Font.GothamBold, 14, CREAM)
jobLabel.TextScaled = true
local repLabel = makeLabel(jobFrame, "Rep 100", UDim2.new(0.38, -7, 1, 0), UDim2.new(0.62, 0, 0, 0), Enum.Font.GothamBold, 12, MINT_BRIGHT)
repLabel.TextScaled = true
repLabel.TextXAlignment = Enum.TextXAlignment.Right

local shopButton = makeButton(gui, "Shop  [U]", UDim2.new(0, 100, 0, 32), UDim2.new(0, 10, 0, 94), MINT)
shopButton.TextScaled = true
local helpButton = makeButton(gui, "Help  [H]", UDim2.new(0, 76, 0, 32), UDim2.new(0, 118, 0, 94), PANEL)
helpButton.TextScaled = true
stroke(helpButton, MINT, 1.5)
local jobsButton = makeButton(gui, "Jobs  [J]", UDim2.new(0, 82, 0, 32), UDim2.new(0, 202, 0, 94), PANEL)
jobsButton.TextScaled = true
stroke(jobsButton, MINT, 1.5)
local fruitButton = makeButton(gui, "Fruit  [F]", UDim2.new(0, 82, 0, 32), UDim2.new(0, 292, 0, 94), PANEL)
fruitButton.TextScaled = true
stroke(fruitButton, MINT, 1.5)
local menuButton = makeButton(gui, "Menu  [Esc]", UDim2.new(0, 96, 0, 30), UDim2.new(1, -106, 1, -112), PANEL)
menuButton.TextScaled = true
stroke(menuButton, MINT, 1.5)

local orderCard = Instance.new("Frame")
orderCard.Name = "OrderCard"
orderCard.AnchorPoint = UDim2.new(1, 0)
orderCard.Position = UDim2.new(1, -10, 0, 60)
orderCard.Size = UDim2.new(0, 250, 0, 240)
orderCard.BackgroundColor3 = DARK
orderCard.BackgroundTransparency = 0.08
orderCard.BorderSizePixel = 0
orderCard.Parent = gui
corner(orderCard, 12)
stroke(orderCard, MINT, 1.5)

local orderTitle = makeLabel(orderCard, "ORDER", UDim2.new(0.4, 0, 0, 24), UDim2.new(0, 12, 0, 8), Enum.Font.GothamBold, 15, GOLD)
orderTitle.TextScaled = true
local orderCustomer = makeLabel(orderCard, "", UDim2.new(0.6, -12, 0, 24), UDim2.new(0.4, 0, 0, 8), Enum.Font.Gotham, 13, CREAM_DIM)
orderCustomer.TextScaled = true
orderCustomer.TextXAlignment = Enum.TextXAlignment.Right

local orderRecipe = makeLabel(orderCard, "No order yet", UDim2.new(1, -24, 0, 30), UDim2.new(0, 12, 0, 34), Enum.Font.GothamBold, 22, CREAM)
orderRecipe.TextScaled = true
orderRecipe.TextWrapped = true

local orderIngredients = makeLabel(orderCard, "Walk to the counter and take an order.", UDim2.new(1, -24, 0, 44), UDim2.new(0, 12, 0, 66), Enum.Font.Gotham, 15, CREAM)
orderIngredients.TextScaled = true
orderIngredients.TextWrapped = true
orderIngredients.RichText = true

local orderReward = makeLabel(orderCard, "", UDim2.new(1, -24, 0, 22), UDim2.new(0, 12, 0, 112), Enum.Font.GothamBold, 16, MINT_BRIGHT)
orderReward.TextScaled = true
local orderSpecial = makeLabel(orderCard, "", UDim2.new(1, -24, 0, 20), UDim2.new(0, 12, 0, 134), Enum.Font.GothamBold, 14, GOLD)
orderSpecial.TextScaled = true

local patienceBack = Instance.new("Frame")
patienceBack.Position = UDim2.new(0, 12, 0, 158)
patienceBack.Size = UDim2.new(1, -24, 0, 8)
patienceBack.BackgroundColor3 = PANEL_DARK
patienceBack.BorderSizePixel = 0
patienceBack.Visible = false
patienceBack.Parent = orderCard
corner(patienceBack, 4)
local patienceFill = Instance.new("Frame")
patienceFill.Size = UDim2.new(1, 0, 1, 0)
patienceFill.BackgroundColor3 = MINT_BRIGHT
patienceFill.BorderSizePixel = 0
patienceFill.Parent = patienceBack
corner(patienceFill, 4)
local patienceLabel = makeLabel(orderCard, "", UDim2.new(1, -24, 0, 14), UDim2.new(0, 12, 0, 170), Enum.Font.Gotham, 12, CREAM_DIM)
patienceLabel.TextScaled = true
patienceLabel.Visible = false

local takeButton = makeButton(orderCard, "Take Order  [T]", UDim2.new(1, -24, 0, 34), UDim2.new(0, 12, 1, -44), MINT_BRIGHT)
takeButton.TextColor3 = DARK
takeButton.TextScaled = true
local orderHint = makeLabel(orderCard, "Blend at the blender", UDim2.new(1, -24, 0, 20), UDim2.new(0, 12, 1, -26), Enum.Font.Gotham, 13, CREAM_DIM)
orderHint.TextScaled = true
orderHint.TextXAlignment = Enum.TextXAlignment.Center
orderHint.Visible = false

local openNowButton = makeButton(orderCard, "Open the shop now  [G]", UDim2.new(1, -24, 0, 34), UDim2.new(0, 12, 1, -44), GOLD)
openNowButton.TextColor3 = DARK
openNowButton.TextScaled = true
openNowButton.Visible = false

local bottomBar = Instance.new("Frame")
bottomBar.Name = "BottomBar"
bottomBar.AnchorPoint = UDim2.new(0.5, 0, 1, 0)
bottomBar.Position = UDim2.new(0.5, 0, 1, -12)
bottomBar.Size = UDim2.new(0, 520, 0, 92)
bottomBar.BackgroundColor3 = DARK
bottomBar.BackgroundTransparency = 0.1
bottomBar.BorderSizePixel = 0
bottomBar.Parent = gui
corner(bottomBar, 12)
stroke(bottomBar, MINT, 1.5)

local mixTitle = makeLabel(bottomBar, "Your blender", UDim2.new(0.4, 0, 0, 20), UDim2.new(0, 12, 0, 6), Enum.Font.GothamBold, 14, GOLD)
mixTitle.TextScaled = true
local luckyLabel = makeLabel(bottomBar, "", UDim2.new(0.3, -12, 0, 20), UDim2.new(0.7, 0, 0, 6), Enum.Font.GothamBold, 13, GOLD)
luckyLabel.TextScaled = true
luckyLabel.TextXAlignment = Enum.TextXAlignment.Right
local comboLabel = makeLabel(bottomBar, "", UDim2.new(0.3, 0, 0, 20), UDim2.new(0.4, 0, 0, 6), Enum.Font.GothamBold, 13, MINT_BRIGHT)
comboLabel.TextScaled = true
comboLabel.TextXAlignment = Enum.TextXAlignment.Center
local comboScale = Instance.new("UIScale")
comboScale.Scale = 1
comboScale.Parent = comboLabel

local mixLabel = makeLabel(bottomBar, "Empty - add fruit at the stations", UDim2.new(1, -24, 0, 26), UDim2.new(0, 12, 0, 26), Enum.Font.GothamBold, 15, CREAM)
mixLabel.TextScaled = true
mixLabel.RichText = true

local clearButton = makeButton(bottomBar, "Clear  [C]", UDim2.new(0, 96, 0, 34), UDim2.new(0, 12, 1, -42), ROSE)
clearButton.TextScaled = true
local blendButton = makeButton(bottomBar, "Blend  [B]", UDim2.new(0, 140, 0, 34), UDim2.new(1, -12, 1, -42), MINT_BRIGHT)
blendButton.TextColor3 = DARK
blendButton.TextScaled = true

local toastHolder = Instance.new("Frame")
toastHolder.Name = "Toasts"
toastHolder.AnchorPoint = UDim2.new(0, 0, 0, 0)
toastHolder.Position = UDim2.new(0, 10, 0, 132)
toastHolder.Size = UDim2.new(0, 360, 0, 200)
toastHolder.BackgroundTransparency = 1
toastHolder.Active = false
toastHolder.Parent = gui
local toastLayout = Instance.new("UIListLayout")
toastLayout.HorizontalAlignment = Enum.HorizontalAlignment.Center
toastLayout.Padding = UDim.new(0, 6)
toastLayout.SortOrder = Enum.SortOrder.LayoutOrder
toastLayout.Parent = toastHolder
local toastCount = 0

local shopPanel = Instance.new("Frame")
shopPanel.Name = "ShopPanel"
shopPanel.AnchorPoint = UDim2.new(0.5, 0.5, 0.5, 0.5)
shopPanel.Position = UDim2.new(0.5, 0, 0.5, 0)
shopPanel.Size = UDim2.new(0, 560, 0, 460)
shopPanel.BackgroundColor3 = DARK
shopPanel.BorderSizePixel = 0
shopPanel.Visible = false
shopPanel.Active = true
shopPanel.ZIndex = 10
shopPanel.Parent = gui
corner(shopPanel, 14)
stroke(shopPanel, GOLD, 2)

local shopTitle = makeLabel(shopPanel, "Shop", UDim2.new(0.5, 0, 0, 32), UDim2.new(0, 16, 0, 8), Enum.Font.GothamBold, 24, GOLD)
shopTitle.TextScaled = true
local shopClose = makeButton(shopPanel, "X", UDim2.new(0, 40, 0, 32), UDim2.new(1, -56, 0, 8), ROSE)
shopClose.TextScaled = true

local upgradeTab = makeButton(shopPanel, "Upgrades", UDim2.new(1 / 3, -10, 0, 36), UDim2.new(0, 10, 0, 50), MINT)
upgradeTab.TextScaled = true
local looksTab = makeButton(shopPanel, "Looks", UDim2.new(1 / 3, -10, 0, 36), UDim2.new(1 / 3, 0, 0, 50), PANEL)
looksTab.TextScaled = true
stroke(looksTab, MINT, 1.5)
local trophyTab = makeButton(shopPanel, "Trophies", UDim2.new(1 / 3, -10, 0, 36), UDim2.new(2 / 3, -10, 0, 50), PANEL)
trophyTab.TextScaled = true
stroke(trophyTab, MINT, 1.5)

local shopContent = Instance.new("ScrollingFrame")
shopContent.Name = "Content"
shopContent.Position = UDim2.new(0, 10, 0, 94)
shopContent.Size = UDim2.new(1, -20, 1, -104)
shopContent.BackgroundTransparency = 1
shopContent.BorderSizePixel = 0
shopContent.ScrollBarThickness = 5
shopContent.ScrollBarImageColor3 = MINT
shopContent.AutomaticCanvasSize = Enum.AutomaticSize.Y
shopContent.CanvasSize = UDim2.new(0, 0, 0, 0)
shopContent.Parent = shopPanel
local shopPadding = Instance.new("UIPadding")
shopPadding.PaddingLeft = UDim.new(0, 2)
shopPadding.PaddingRight = UDim.new(0, 8)
shopPadding.PaddingTop = UDim.new(0, 4)
shopPadding.PaddingBottom = UDim.new(0, 8)
shopPadding.Parent = shopContent
local shopLayout = Instance.new("UIListLayout")
shopLayout.Padding = UDim.new(0, 8)
shopLayout.SortOrder = Enum.SortOrder.LayoutOrder
shopLayout.Parent = shopContent

local resultsPanel = Instance.new("Frame")
resultsPanel.Name = "ResultsPanel"
resultsPanel.AnchorPoint = UDim2.new(0.5, 0.5, 0.5, 0.5)
resultsPanel.Position = UDim2.new(0.5, 0, 0.5, 0)
resultsPanel.Size = UDim2.new(0, 420, 0, 270)
resultsPanel.BackgroundColor3 = DARK
resultsPanel.BorderSizePixel = 0
resultsPanel.Visible = false
resultsPanel.Active = true
resultsPanel.ZIndex = 8
resultsPanel.Parent = gui
corner(resultsPanel, 14)
stroke(resultsPanel, GOLD, 2)

local resultsTitle = makeLabel(resultsPanel, "Shift complete!", UDim2.new(1, -24, 0, 34), UDim2.new(0, 12, 0, 10), Enum.Font.GothamBold, 26, GOLD)
resultsTitle.TextScaled = true
resultsTitle.TextXAlignment = Enum.TextXAlignment.Center
local resultsBody = makeLabel(resultsPanel, "", UDim2.new(1, -24, 0, 110), UDim2.new(0, 12, 0, 52), Enum.Font.Gotham, 17, CREAM)
resultsBody.TextScaled = true
resultsBody.TextWrapped = true
resultsBody.TextXAlignment = Enum.TextXAlignment.Center
local resultsCountdown = makeLabel(resultsPanel, "", UDim2.new(1, -24, 0, 24), UDim2.new(0, 12, 1, -42), Enum.Font.GothamBold, 16, MINT_BRIGHT)
resultsCountdown.TextScaled = true
resultsCountdown.TextXAlignment = Enum.TextXAlignment.Center
local resultsShopButton = makeButton(resultsPanel, "Open shop", UDim2.new(0, 150, 0, 34), UDim2.new(0.5, -158, 0, 168), MINT)
resultsShopButton.TextScaled = true
local resultsMenuButton = makeButton(resultsPanel, "Choose next shop", UDim2.new(0, 150, 0, 34), UDim2.new(0.5, 8, 0, 168), GOLD)
resultsMenuButton.TextColor3 = DARK
resultsMenuButton.TextScaled = true

local menuPanel = Instance.new("Frame")
menuPanel.Name = "MenuPanel"
menuPanel.Size = UDim2.new(1, 0, 1, 0)
menuPanel.Position = UDim2.new(0, 0, 0, 0)
menuPanel.BackgroundColor3 = DARK
menuPanel.BackgroundTransparency = 0.2
menuPanel.BorderSizePixel = 0
menuPanel.Visible = true
menuPanel.Active = true
menuPanel.ZIndex = 30
menuPanel.Parent = gui

local menuCard = Instance.new("Frame")
menuCard.Name = "MenuCard"
menuCard.AnchorPoint = UDim2.new(0.5, 0, 0.5, 0)
menuCard.Position = UDim2.new(0.5, 0, 0.5, 0)
menuCard.Size = UDim2.new(0, 600, 0, 560)
menuCard.BackgroundColor3 = PANEL
menuCard.BorderSizePixel = 0
menuCard.Active = true
menuCard.ZIndex = 31
menuCard.Parent = menuPanel
corner(menuCard, 18)
stroke(menuCard, MINT, 2)

local menuTitle = makeLabel(menuCard, "SMOOTHIE SQUAD", UDim2.new(1, -40, 0, 46), UDim2.new(0, 20, 0, 14), Enum.Font.GothamBold, 34, GOLD)
menuTitle.TextScaled = true
menuTitle.TextXAlignment = Enum.TextXAlignment.Center
local menuSubtitle = makeLabel(menuCard, "Pick a shop, then run the shift. Earn stars to unlock the next shop.", UDim2.new(1, -40, 0, 26), UDim2.new(0, 20, 0, 60), Enum.Font.Gotham, 15, CREAM_DIM)
menuSubtitle.TextScaled = true
menuSubtitle.TextWrapped = true
menuSubtitle.TextXAlignment = Enum.TextXAlignment.Center
local menuCareer = makeLabel(menuCard, "Career stars: 0", UDim2.new(1, -40, 0, 24), UDim2.new(0, 20, 0, 90), Enum.Font.GothamBold, 16, MINT_BRIGHT)
menuCareer.TextScaled = true
menuCareer.TextXAlignment = Enum.TextXAlignment.Center

local careerMapLabel = makeLabel(menuCard, "Career map", UDim2.new(1, -40, 0, 18), UDim2.new(0, 20, 0, 116), Enum.Font.GothamBold, 13, CREAM_DIM)
careerMapLabel.TextScaled = true
careerMapLabel.TextXAlignment = Enum.TextXAlignment.Center
local careerPath = Instance.new("Frame")
careerPath.Name = "CareerPath"
careerPath.Position = UDim2.new(0, 20, 0, 136)
careerPath.Size = UDim2.new(1, -40, 0, 56)
careerPath.BackgroundTransparency = 1
careerPath.ZIndex = 32
careerPath.Parent = menuCard
local pathRail = Instance.new("Frame")
pathRail.Position = UDim2.new(0, 10, 0.5, -2)
pathRail.Size = UDim2.new(1, -20, 0, 4)
pathRail.BackgroundColor3 = PANEL_DARK
pathRail.BorderSizePixel = 0
pathRail.ZIndex = 32
pathRail.Parent = careerPath
corner(pathRail, 2)
local careerRow = Instance.new("Frame")
careerRow.Size = UDim2.new(1, 0, 1, 0)
careerRow.BackgroundTransparency = 1
careerRow.ZIndex = 33
careerRow.Parent = careerPath
local careerRowLayout = Instance.new("UIListLayout")
careerRowLayout.FillDirection = Enum.FillDirection.Horizontal
careerRowLayout.HorizontalAlignment = Enum.HorizontalAlignment.Center
careerRowLayout.VerticalAlignment = Enum.VerticalAlignment.Center
careerRowLayout.Padding = UDim.new(0, 10)
careerRowLayout.SortOrder = Enum.SortOrder.LayoutOrder
careerRowLayout.Parent = careerRow

local menuList = Instance.new("ScrollingFrame")
menuList.Name = "MenuShops"
menuList.Position = UDim2.new(0, 20, 0, 204)
menuList.Size = UDim2.new(1, -40, 1, -268)
menuList.BackgroundTransparency = 1
menuList.BorderSizePixel = 0
menuList.ScrollBarThickness = 5
menuList.ScrollBarImageColor3 = MINT
menuList.AutomaticCanvasSize = Enum.AutomaticSize.Y
menuList.CanvasSize = UDim2.new(0, 0, 0, 0)
menuList.ZIndex = 32
menuList.Parent = menuCard
local menuLayout = Instance.new("UIListLayout")
menuLayout.Padding = UDim.new(0, 8)
menuLayout.SortOrder = Enum.SortOrder.LayoutOrder
menuLayout.Parent = menuList

local menuStart = makeButton(menuCard, "Open the shop now", UDim2.new(0.5, -10, 0, 40), UDim2.new(0, 20, 1, -56), MINT_BRIGHT)
menuStart.TextColor3 = DARK
menuStart.TextScaled = true
local menuHelp = makeButton(menuCard, "How to play", UDim2.new(0.5, -10, 0, 40), UDim2.new(0.5, 10, 1, -56), PANEL)
menuHelp.TextScaled = true
stroke(menuHelp, MINT, 1.5)
local menuCloseX = makeButton(menuCard, "X", UDim2.new(0, 40, 0, 32), UDim2.new(1, -52, 0, 14), ROSE)
menuCloseX.TextScaled = true

local helpPanel = Instance.new("Frame")
helpPanel.Name = "HelpPanel"
helpPanel.AnchorPoint = UDim2.new(0.5, 0.5, 0.5, 0.5)
helpPanel.Position = UDim2.new(0.5, 0, 0.5, 0)
helpPanel.Size = UDim2.new(0, 520, 0, 340)
helpPanel.BackgroundColor3 = DARK
helpPanel.BorderSizePixel = 0
helpPanel.Visible = false
helpPanel.Active = true
helpPanel.ZIndex = 12
helpPanel.Parent = gui
corner(helpPanel, 14)
stroke(helpPanel, MINT, 2)
local helpTitle = makeLabel(helpPanel, "How to play", UDim2.new(0.6, 0, 0, 32), UDim2.new(0, 16, 0, 10), Enum.Font.GothamBold, 24, MINT_BRIGHT)
helpTitle.TextScaled = true
local helpClose = makeButton(helpPanel, "X", UDim2.new(0, 40, 0, 32), UDim2.new(1, -56, 0, 10), ROSE)
helpClose.TextScaled = true
local helpBody = Instance.new("TextLabel")
helpBody.BackgroundTransparency = 1
helpBody.TextColor3 = CREAM
helpBody.Font = Enum.Font.Gotham
helpBody.TextSize = 15
helpBody.TextWrapped = true
helpBody.TextXAlignment = Enum.TextXAlignment.Left
helpBody.TextYAlignment = Enum.TextYAlignment.Top
helpBody.Position = UDim2.new(0, 16, 0, 52)
helpBody.Size = UDim2.new(1, -32, 1, -112)
helpBody.Text = table.concat({
	"1. Walk to the counter and press Take Order (or T).",
	"2. Read the order bubble above the customer.",
	"3. Walk to the fruit stations and press E to add fruit.",
	"4. Walk to the blender and press Blend (or B).",
	"5. Clear mistakes with C, then try again.",
	"",
	"Perfect orders build a combo. The daily special pays double.",
	"Customers lose patience while they wait. Serve fast for a speed tip.",
	"Gold VIP customers pay more. Let a customer run out and you lose your combo.",
	"Earn cash, level up and buy upgrades or looks in the shop.",
	"Jobs add bonuses: Cashier, Blender, Fruit Fetcher and Cleaner. Press J to pick one.",
	"The job of the shift pays double. Rush hour pays 25% more and sends a bigger queue.",
	"Meet the shift goal for a bonus, and come back daily for a streak reward.",
	"Press F to add fruit from the panel, or walk to a shining station.",
	"Waiting for the shop to open? Press G or Open the shop now.",
	"",
	"Mobile: tap the screen buttons and the E prompts.",
	"Gamepad: Y take, B blend, L2 clear, L1 shop, R3 jobs, X fruit.",
}, "\n")
helpBody.Parent = helpPanel

local soundButton = makeButton(helpPanel, "Sound: On", UDim2.new(1 / 3, -16, 0, 32), UDim2.new(0, 14, 1, -44), PANEL)
soundButton.TextScaled = true
stroke(soundButton, MINT, 1.5)
local tutorialButton = makeButton(helpPanel, "Show tutorial", UDim2.new(1 / 3, -16, 0, 32), UDim2.new(1 / 3, 0, 1, -44), PANEL)
tutorialButton.TextScaled = true
stroke(tutorialButton, MINT, 1.5)
local skipTutorialButton = makeButton(helpPanel, "Skip tutorial", UDim2.new(1 / 3, -16, 0, 32), UDim2.new(2 / 3, -14, 1, -44), PANEL)
skipTutorialButton.TextScaled = true
stroke(skipTutorialButton, MINT, 1.5)

local jobsPanel = Instance.new("Frame")
jobsPanel.Name = "JobsPanel"
jobsPanel.AnchorPoint = UDim2.new(0.5, 0.5, 0.5, 0.5)
jobsPanel.Position = UDim2.new(0.5, 0, 0.5, 0)
jobsPanel.Size = UDim2.new(0, 460, 0, 340)
jobsPanel.BackgroundColor3 = DARK
jobsPanel.BorderSizePixel = 0
jobsPanel.Visible = false
jobsPanel.Active = true
jobsPanel.ZIndex = 12
jobsPanel.Parent = gui
corner(jobsPanel, 14)
stroke(jobsPanel, GOLD, 2)

local jobsTitle = makeLabel(jobsPanel, "Choose a job", UDim2.new(0.6, 0, 0, 32), UDim2.new(0, 16, 0, 10), Enum.Font.GothamBold, 24, GOLD)
jobsTitle.TextScaled = true
local jobsClose = makeButton(jobsPanel, "X", UDim2.new(0, 40, 0, 32), UDim2.new(1, -56, 0, 10), ROSE)
jobsClose.TextScaled = true
local jobsCurrent = makeLabel(jobsPanel, "You are the Cashier.", UDim2.new(1, -32, 0, 22), UDim2.new(0, 16, 0, 46), Enum.Font.Gotham, 15, CREAM_DIM)
jobsCurrent.TextScaled = true
local jobsHint = makeLabel(jobsPanel, Config.JOB_HELP, UDim2.new(1, -32, 0, 20), UDim2.new(0, 16, 0, 68), Enum.Font.Gotham, 13, CREAM_DIM)
jobsHint.TextScaled = true
jobsHint.TextWrapped = true

local jobsList = Instance.new("Frame")
jobsList.Position = UDim2.new(0, 14, 0, 94)
jobsList.Size = UDim2.new(1, -28, 1, -108)
jobsList.BackgroundTransparency = 1
jobsList.Parent = jobsPanel
local jobsLayout = Instance.new("UIListLayout")
jobsLayout.Padding = UDim.new(0, 8)
jobsLayout.SortOrder = Enum.SortOrder.LayoutOrder
jobsLayout.Parent = jobsList

local jobButtons = {}
for index, info in ipairs(Config.JOBS) do
	local row = Instance.new("Frame")
	row.Size = UDim2.new(1, 0, 0, 46)
	row.BackgroundColor3 = PANEL
	row.BorderSizePixel = 0
	row.LayoutOrder = index
	row.Parent = jobsList
	corner(row, 10)
	stroke(row, Color3.fromRGB(72, 60, 52), 1)
	local name = makeLabel(row, info.job, UDim2.new(0, 150, 0, 20), UDim2.new(0, 12, 0, 5), Enum.Font.GothamBold, 17, CREAM)
	name.TextScaled = true
	local blurb = makeLabel(row, info.blurb, UDim2.new(1, -180, 0, 18), UDim2.new(0, 12, 0, 24), Enum.Font.Gotham, 12, CREAM_DIM)
	blurb.TextScaled = true
	blurb.TextWrapped = true
	local pick = makeButton(row, "Take job", UDim2.new(0, 110, 0, 34), UDim2.new(1, -122, 0.5, -17), MINT)
	pick.TextScaled = true
	pick.Activated:Connect(function()
		setJobEvent:FireServer(info.job)
	end)
	jobButtons[info.job] = pick
end

local fruitPanel = Instance.new("Frame")
fruitPanel.Name = "FruitPanel"
fruitPanel.AnchorPoint = UDim2.new(0.5, 0.5, 0.5, 0.5)
fruitPanel.Position = UDim2.new(0.5, 0, 0.5, 0)
fruitPanel.Size = UDim2.new(0, 480, 0, 360)
fruitPanel.BackgroundColor3 = DARK
fruitPanel.BorderSizePixel = 0
fruitPanel.Visible = false
fruitPanel.Active = true
fruitPanel.ZIndex = 12
fruitPanel.Parent = gui
corner(fruitPanel, 14)
stroke(fruitPanel, MINT_BRIGHT, 2)

local fruitTitle = makeLabel(fruitPanel, "Add fruit", UDim2.new(0.6, 0, 0, 32), UDim2.new(0, 16, 0, 10), Enum.Font.GothamBold, 24, MINT_BRIGHT)
fruitTitle.TextScaled = true
local fruitClose = makeButton(fruitPanel, "X", UDim2.new(0, 40, 0, 32), UDim2.new(1, -56, 0, 10), ROSE)
fruitClose.TextScaled = true
local fruitHint = makeLabel(fruitPanel, "Tap a fruit to drop it in your blender. The pickup stations still work too.", UDim2.new(1, -32, 0, 22), UDim2.new(0, 16, 0, 46), Enum.Font.Gotham, 13, CREAM_DIM)
fruitHint.TextScaled = true
fruitHint.TextWrapped = true

local fruitGrid = Instance.new("Frame")
fruitGrid.Position = UDim2.new(0, 14, 0, 78)
fruitGrid.Size = UDim2.new(1, -28, 1, -92)
fruitGrid.BackgroundTransparency = 1
fruitGrid.Parent = fruitPanel
local fruitLayout = Instance.new("UIGridLayout")
fruitLayout.CellSize = UDim2.new(0.25, -8, 0, 48)
fruitLayout.CellPadding = UDim2.new(0, 8, 0, 8)
fruitLayout.SortOrder = Enum.SortOrder.LayoutOrder
fruitLayout.Parent = fruitGrid

for index, ingredient in ipairs(Config.INGREDIENTS) do
	local color = Config.INGREDIENT_COLORS[ingredient] or MINT
	local button = makeButton(fruitGrid, ingredient, UDim2.new(0, 100, 0, 48), UDim2.new(0, 0, 0, 0), color)
	button.LayoutOrder = index
	button.TextScaled = true
	button.TextColor3 = DARK
	button.Activated:Connect(function()
		addEvent:FireServer(ingredient)
	end)
end

local state = nil
local phaseRemaining = 0
local lastPhase = nil
local saveWarned = false
local shopTab = "Upgrades"
local shopKey = ""
local mixKey = ""

local tutorialCounter = workspace:WaitForChild("Counter")
local tutorialBlender = workspace:WaitForChild("Blender")
local tutorialFruit = workspace:WaitForChild("Ingredients"):WaitForChild("Strawberry")
local tutorialBuyPad = workspace:WaitForChild("BuyPad")
local tutorialHighlight = nil
local tutorialTarget = nil
local forceTutorial = false
local forceServed = 0
local forceUpgrades = 0

local function clearTutorialHighlight()
	if tutorialHighlight then
		tutorialHighlight:Destroy()
		tutorialHighlight = nil
	end
	tutorialTarget = nil
end

local function setTutorialHighlight(part)
	if tutorialTarget == part then
		return
	end
	clearTutorialHighlight()
	if not part then
		return
	end
	local highlight = Instance.new("Highlight")
	highlight.FillColor = GOLD
	highlight.OutlineColor = CREAM
	highlight.FillTransparency = 0.55
	highlight.OutlineTransparency = 0
	highlight.DepthMode = Enum.HighlightDepthMode.Occluded
	highlight.Parent = part
	tutorialHighlight = highlight
	tutorialTarget = part
end

local function countPlayerUpgrades(current)
	local total = 0
	for _, level in pairs(current.upgrades) do
		total = total + level
	end
	return total
end

local function updateTutorial()
	if not state then
		clearTutorialHighlight()
		return
	end
	if forceTutorial then
		if state.served > forceServed or countPlayerUpgrades(state) > forceUpgrades then
			forceTutorial = false
			clearTutorialHighlight()
			return
		end
	elseif state.tutorialDone then
		clearTutorialHighlight()
		return
	end

	local text
	local target
	local needsOrderHint = false
	if forceTutorial then
		if not state.order then
			text = "Step 1: Take an order at the counter."
			target = tutorialCounter
		else
			local made = Recipes.findByIngredients(state.mix)
			if made and made.name == state.order.name then
				text = "Step 3: Blend at the blender."
				target = tutorialBlender
			else
				text = "Step 2: Add the right fruit at a shining station."
				target = tutorialFruit
			end
			needsOrderHint = true
		end
	elseif state.served == 0 and not state.order then
		text = "Step 1: Take an order at the counter."
		target = tutorialCounter
	elseif state.order then
		local made = Recipes.findByIngredients(state.mix)
		if made and made.name == state.order.name then
			text = "Step 3: Blend at the blender."
			target = tutorialBlender
		else
			text = "Step 2: Add the right fruit at a shining station."
			target = tutorialFruit
		end
		needsOrderHint = true
	elseif countPlayerUpgrades(state) == 0 then
		text = "Step 4: Buy an upgrade in the shop."
		target = tutorialBuyPad
	else
		clearTutorialHighlight()
		return
	end
	if needsOrderHint then
		orderHint.Text = text
		orderHint.TextColor3 = GOLD
		orderHint.Visible = true
	else
		orderReward.Text = text
		orderReward.TextColor3 = GOLD
		orderHint.Visible = false
	end
	setTutorialHighlight(target)
end

local localCupLayers = {}

local function buildLocalCup()
	local cup = Instance.new("Part")
	cup.Name = "LocalSmoothieCup"
	cup.Size = Vector3.new(2, 2.6, 2)
	cup.CFrame = CFrame.new(-4, 5.4, 4)
	cup.Anchored = true
	cup.CanCollide = false
	cup.CanQuery = false
	cup.CanTouch = false
	cup.Material = Enum.Material.Glass
	cup.Color = Color3.fromRGB(235, 240, 245)
	cup.Transparency = 0.35
	cup.Parent = workspace

	local straw = Instance.new("Part")
	straw.Name = "LocalSmoothieStraw"
	straw.Size = Vector3.new(0.16, 2.8, 0.16)
	straw.CFrame = CFrame.new(-3.45, 5.9, 4) * CFrame.Angles(0, 0, math.rad(-15))
	straw.Anchored = true
	straw.CanCollide = false
	straw.CanQuery = false
	straw.CanTouch = false
	straw.Color = Color3.fromRGB(150, 230, 200)
	straw.Material = Enum.Material.SmoothPlastic
	straw.Parent = workspace

	for index = 1, Config.MAX_MIX do
		local layer = Instance.new("Part")
		layer.Name = "LocalSmoothieLayer" .. index
		layer.Size = Vector3.new(1.7, 0.34, 1.7)
		layer.CFrame = CFrame.new(-4, 4.3 + (index - 1) * 0.36, 4)
		layer.Anchored = true
		layer.CanCollide = false
		layer.CanQuery = false
		layer.CanTouch = false
		layer.Material = Enum.Material.SmoothPlastic
		layer.Transparency = 1
		layer.Parent = workspace
		localCupLayers[index] = layer
	end
end

local function updateLocalCup(mix)
	for index, layer in ipairs(localCupLayers) do
		local ingredient = mix[index]
		if ingredient then
			local wasEmpty = layer.Transparency >= 0.99
			layer.Color = Config.INGREDIENT_COLORS[ingredient] or CREAM
			layer.Transparency = 0.05
			if wasEmpty then
				layer.Size = Vector3.new(1.7, 0.05, 1.7)
				TweenService:Create(layer, TweenInfo.new(0.3, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Size = Vector3.new(1.7, 0.34, 1.7) }):Play()
			else
				layer.Size = Vector3.new(1.7, 0.34, 1.7)
			end
		else
			layer.Transparency = 1
			layer.Size = Vector3.new(1.7, 0.34, 1.7)
		end
	end
end

local function clearChildren(parent)
	for _, child in ipairs(parent:GetChildren()) do
		if child:IsA("GuiObject") then
			child:Destroy()
		end
	end
end

local menuKey = nil

local function starMarks(count)
	local text = ""
	for index = 1, Config.STARS_PER_SHOP do
		text = text .. (index <= (count or 0) and "★" or "☆")
	end
	return text
end

local function menuSignature()
	local st = state
	local parts = {
		tostring(st and st.phase or ""),
		tostring(st and st.careerStars or 0),
		tostring(st and (st.activeShop or st.shopId) or Config.DEFAULT_SHOP),
	}
	for _, shop in ipairs(Config.SHOPS) do
		table.insert(parts, tostring((st and st.shopStars and st.shopStars[shop.id]) or 0))
	end
	return table.concat(parts, "|")
end

local function renderMenu()
	if not state then
		menuCareer.Text = "Pick a shop to begin."
		return
	end
	local career = state.careerStars or 0
	local activeId = state.activeShop or state.shopId or Config.DEFAULT_SHOP
	local activeShop = Config.SHOP_BY_ID[activeId]
	menuCareer.Text = "Career stars: " .. career .. " / " .. (#Config.SHOPS * Config.STARS_PER_SHOP) .. (activeShop and ("   Now: " .. activeShop.name) or "")
	if state.phase == "PREP" then
		menuStart.Text = "Open the shop now"
	else
		menuStart.Text = "Back to the shop"
	end
	clearChildren(careerRow)
	local nodeOrder = 0
	for _, shop in ipairs(Config.SHOPS) do
		nodeOrder = nodeOrder + 1
		local earned = (state.shopStars and state.shopStars[shop.id]) or 0
		local locked = career < shop.unlockStars
		local isActive = shop.id == activeId
		local node = Instance.new("TextButton")
		node.Size = UDim2.new(0, 52, 0, 52)
		node.BackgroundColor3 = isActive and (shop.accent or MINT) or (locked and PANEL_DARK or PANEL)
		node.TextColor3 = isActive and DARK or (locked and CREAM_DIM or CREAM)
		node.Font = Enum.Font.GothamBold
		node.TextSize = 13
		node.Text = locked and "?" or starMarks(earned)
		node.TextScaled = true
		node.BorderSizePixel = 0
		node.LayoutOrder = nodeOrder
		node.ZIndex = 34
		node.Parent = careerRow
		corner(node, 26)
		stroke(node, isActive and GOLD or (shop.accent or MINT), isActive and 3 or 1.5)
		node.Activated:Connect(function()
			selectShopEvent:FireServer(shop.id)
		end)
	end
	clearChildren(menuList)
	local order = 0
	for _, shop in ipairs(Config.SHOPS) do
		order = order + 1
		local earned = (state.shopStars and state.shopStars[shop.id]) or 0
		local locked = career < shop.unlockStars
		local isActive = shop.id == activeId
		local row = Instance.new("Frame")
		row.Size = UDim2.new(1, -6, 0, 64)
		row.BackgroundColor3 = isActive and Color3.fromRGB(50, 66, 60) or PANEL_DARK
		row.BorderSizePixel = 0
		row.LayoutOrder = order
		row.ZIndex = 33
		row.Parent = menuList
		corner(row, 10)
		stroke(row, shop.accent or MINT, isActive and 2 or 1)
		local name = makeLabel(row, shop.name, UDim2.new(0.44, -12, 0, 22), UDim2.new(0, 12, 0, 8), Enum.Font.GothamBold, 18, locked and CREAM_DIM or CREAM)
		name.TextScaled = true
		name.ZIndex = 34
		local detail = locked and ("Need " .. shop.unlockStars .. " stars") or shop.blurb
		local blurb = makeLabel(row, detail, UDim2.new(0.56, -132, 0, 20), UDim2.new(0, 12, 0, 30), Enum.Font.Gotham, 13, locked and ROSE or CREAM_DIM)
		blurb.TextScaled = true
		blurb.TextWrapped = true
		blurb.ZIndex = 34
		local marks = makeLabel(row, starMarks(earned), UDim2.new(0.56, -132, 0, 18), UDim2.new(0, 12, 0, 44), Enum.Font.GothamBold, 14, GOLD)
		marks.TextScaled = true
		marks.ZIndex = 34
		local choose = makeButton(row, isActive and "Playing" or (locked and "Locked" or "Play"), UDim2.new(0, 110, 0, 38), UDim2.new(1, -122, 0.5, -19), locked and PANEL or (isActive and PANEL_DARK or MINT))
		choose.TextScaled = true
		choose.ZIndex = 34
		choose.Activated:Connect(function()
			selectShopEvent:FireServer(shop.id)
		end)
	end
end

local function setControlsEnabled(enabled)
	pcall(function()
		local playerScripts = player:FindFirstChild("PlayerScripts")
		local playerModule = playerScripts and playerScripts:FindFirstChild("PlayerModule")
		if playerModule then
			local controls = require(playerModule):GetControls()
			if controls then
				if enabled then
					controls:Enable()
				else
					controls:Disable()
				end
			end
		end
	end)
end

local function openMenu()
	menuPanel.Visible = true
	shopPanel.Visible = false
	helpPanel.Visible = false
	jobsPanel.Visible = false
	fruitPanel.Visible = false
	setControlsEnabled(false)
	renderMenu()
end

local function closeMenu()
	menuPanel.Visible = false
	setControlsEnabled(true)
end

local function sortedKeys(t)
	local keys = {}
	for key in pairs(t) do
		table.insert(keys, key)
	end
	table.sort(keys)
	return keys
end

local function stateShopKey()
	if not state then
		return ""
	end
	local owned = table.concat(sortedKeys(state.owned), ",")
	local unlocked = table.concat(sortedKeys(state.unlocked), ",")
	local upgrades = {}
	for _, key in ipairs(sortedKeys(state.upgrades)) do
		table.insert(upgrades, key .. state.upgrades[key])
	end
	return table.concat({
		shopTab,
		owned,
		unlocked,
		table.concat(upgrades, ","),
		tostring(state.equipped.Aura),
		tostring(state.equipped.Trail),
		tostring(state.equipped.Hat),
	}, "|")
end

local function rowFrame(parent, order, height)
	local frame = Instance.new("Frame")
	frame.Size = UDim2.new(1, -12, 0, height or 76)
	frame.BackgroundColor3 = PANEL
	frame.BorderSizePixel = 0
	frame.LayoutOrder = order
	frame.Parent = parent
	corner(frame, 10)
	stroke(frame, Color3.fromRGB(72, 60, 52), 1)
	return frame
end

local function renderShop()
	if not state then
		return
	end
	clearChildren(shopContent)

	upgradeTab.BackgroundColor3 = shopTab == "Upgrades" and MINT or PANEL
	looksTab.BackgroundColor3 = shopTab == "Looks" and MINT or PANEL
	trophyTab.BackgroundColor3 = shopTab == "Trophies" and MINT or PANEL

	local order = 1
	if shopTab == "Upgrades" then
		for _, definition in ipairs(Config.UPGRADES) do
			local level = state.upgrades[definition.id] or 0
			local maxed = level >= definition.max
			local cost = definition.costs[level + 1]
			local frame = rowFrame(shopContent, order)
			order = order + 1

			local name = makeLabel(frame, definition.icon .. "  " .. definition.name, UDim2.new(0.62, 0, 0, 22), UDim2.new(0, 12, 0, 8), Enum.Font.GothamBold, 17, CREAM)
			name.TextScaled = true
			local blurb = makeLabel(frame, definition.blurb, UDim2.new(0.66, -12, 0, 20), UDim2.new(0, 12, 0, 30), Enum.Font.Gotham, 13, CREAM_DIM)
			blurb.TextScaled = true
			blurb.TextWrapped = true
			local levelText = makeLabel(frame, "Level " .. level .. "/" .. definition.max, UDim2.new(0.5, 0, 0, 18), UDim2.new(0, 12, 1, -24), Enum.Font.GothamBold, 13, MINT_BRIGHT)
			levelText.TextScaled = true

			local button = makeButton(frame, maxed and "MAXED" or fmtMoney(cost or 0), UDim2.new(0, 118, 0, 36), UDim2.new(1, -130, 0.5, -18), maxed and PANEL_DARK or (state.cash >= (cost or 0) and MINT or ROSE))
			button.TextScaled = true
			button.Activated:Connect(function()
				if not maxed then
					buyEvent:FireServer(definition.id)
				end
			end)
		end
	elseif shopTab == "Looks" then
		for _, category in ipairs(Config.COSMETIC_CATEGORIES) do
			local header = makeLabel(shopContent, category, UDim2.new(1, -12, 0, 26), UDim2.new(0, 0, 0, 0), Enum.Font.GothamBold, 18, GOLD)
			header.LayoutOrder = order
			order = order + 1

			for _, cosmetic in ipairs(Config.COSMETICS_BY_CATEGORY[category]) do
				local frame = rowFrame(shopContent, order)
				order = order + 1
				local owned = state.owned[cosmetic.id] == true
				local equipped = state.equipped[category] == cosmetic.id

				local swatch = Instance.new("Frame")
				swatch.Position = UDim2.new(0, 12, 0.5, -12)
				swatch.Size = UDim2.new(0, 24, 0, 24)
				swatch.BackgroundColor3 = cosmetic.color or PANEL_DARK
				swatch.BorderSizePixel = 0
				swatch.Parent = frame
				corner(swatch, 6)
				stroke(swatch, Color3.fromRGB(90, 78, 68), 1)

				local name = makeLabel(frame, cosmetic.name, UDim2.new(0.62, -50, 0, 22), UDim2.new(0, 46, 0, 8), Enum.Font.GothamBold, 17, CREAM)
				name.TextScaled = true
				local price = makeLabel(frame, owned and (equipped and "Wearing" or "Owned") or fmtMoney(cosmetic.cost), UDim2.new(0.6, -50, 0, 20), UDim2.new(0, 46, 0, 30), Enum.Font.Gotham, 13, owned and MINT_BRIGHT or CREAM_DIM)
				price.TextScaled = true

				local button
				if equipped then
					button = makeButton(frame, "Wearing", UDim2.new(0, 118, 0, 36), UDim2.new(1, -130, 0.5, -18), PANEL_DARK)
				elseif owned then
					button = makeButton(frame, "Equip", UDim2.new(0, 118, 0, 36), UDim2.new(1, -130, 0.5, -18), MINT)
				else
					button = makeButton(frame, "Buy " .. fmtMoney(cosmetic.cost), UDim2.new(0, 118, 0, 36), UDim2.new(1, -130, 0.5, -18), state.cash >= cosmetic.cost and MINT or ROSE)
				end
				button.TextScaled = true
				button.Activated:Connect(function()
					if not equipped then
						cosmeticEvent:FireServer(cosmetic.id)
					end
				end)
			end
		end
	else
		local globalHeader = makeLabel(shopContent, "Global top cash", UDim2.new(1, -12, 0, 26), UDim2.new(0, 0, 0, 0), Enum.Font.GothamBold, 18, GOLD)
		globalHeader.LayoutOrder = order
		order = order + 1
		if #globalTop == 0 then
			local empty = makeLabel(shopContent, "Scores load in a moment. Serve a few smoothies to get on the board.", UDim2.new(1, -12, 0, 40), UDim2.new(0, 0, 0, 0), Enum.Font.Gotham, 14, CREAM_DIM)
			empty.LayoutOrder = order
			empty.TextWrapped = true
			order = order + 1
		else
			for index, entry in ipairs(globalTop) do
				local frame = rowFrame(shopContent, order, 38)
				order = order + 1
				local rank = makeLabel(frame, "#" .. index, UDim2.new(0, 40, 1, 0), UDim2.new(0, 10, 0, 0), Enum.Font.GothamBold, 15, GOLD)
				rank.TextScaled = true
				local name = makeLabel(frame, entry.name, UDim2.new(1, -160, 1, 0), UDim2.new(0, 50, 0, 0), Enum.Font.Gotham, 15, CREAM)
				name.TextScaled = true
				local cash = makeLabel(frame, fmtMoney(entry.cash), UDim2.new(0, 100, 1, 0), UDim2.new(1, -110, 0, 0), Enum.Font.GothamBold, 15, MINT_BRIGHT)
				cash.TextScaled = true
				cash.TextXAlignment = Enum.TextXAlignment.Right
			end
		end

		local trophyHeader = makeLabel(shopContent, "Trophies", UDim2.new(1, -12, 0, 26), UDim2.new(0, 0, 0, 0), Enum.Font.GothamBold, 18, GOLD)
		trophyHeader.LayoutOrder = order
		order = order + 1
		for _, achievement in ipairs(Config.ACHIEVEMENTS) do
			local unlocked = state.unlocked[achievement.id] == true
			local frame = rowFrame(shopContent, order, 66)
			order = order + 1
			local mark = makeLabel(frame, unlocked and "DONE" or "LOCKED", UDim2.new(0, 70, 0, 18), UDim2.new(0, 10, 0, 6), Enum.Font.GothamBold, 12, unlocked and MINT_BRIGHT or CREAM_DIM)
			mark.TextScaled = true
			local name = makeLabel(frame, achievement.name, UDim2.new(1, -100, 0, 20), UDim2.new(0, 10, 0, 24), Enum.Font.GothamBold, 16, unlocked and CREAM or CREAM_DIM)
			name.TextScaled = true
			local blurb = makeLabel(frame, achievement.blurb, UDim2.new(1, -20, 0, 18), UDim2.new(0, 10, 0, 44), Enum.Font.Gotham, 12, CREAM_DIM)
			blurb.TextScaled = true
			blurb.TextWrapped = true
		end
	end

	shopKey = stateShopKey()
end

local function renderResults()
	if state and state.phase == "RESULTS" and state.lastShift then
		resultsPanel.Visible = true
		local shopName = state.lastShift.shop and Config.SHOP_BY_ID[state.lastShift.shop] and Config.SHOP_BY_ID[state.lastShift.shop].name or ""
		resultsTitle.Text = shopName ~= "" and ("Shift complete: " .. shopName) or "Shift complete!"
		resultsBody.Text = string.format(
			"Shift goal %s (%d perfects)\nEarned %s\nMissed customers %d\nRating %d/3 stars  %s\nBest shift %s",
			state.lastShift.goalMet and "met" or "missed",
			state.lastShift.goal or 5,
			fmtMoney(state.lastShift.earned),
			state.lastShift.missed or 0,
			state.lastShift.stars or 0,
			starMarks(state.lastShift.stars),
			fmtMoney(state.lastShift.best)
		)
	else
		resultsPanel.Visible = false
	end
end

local function toast(text, color)
	toastCount = toastCount + 1
	local toastLabel = Instance.new("TextLabel")
	toastLabel.Name = "Toast" .. toastCount
	toastLabel.Size = UDim2.new(1, 0, 0, 34)
	toastLabel.BackgroundColor3 = DARK
	toastLabel.BackgroundTransparency = 0.08
	toastLabel.TextColor3 = color or CREAM
	toastLabel.Font = Enum.Font.GothamBold
	toastLabel.TextSize = 15
	toastLabel.TextScaled = true
	toastLabel.TextWrapped = true
	toastLabel.Text = text
	toastLabel.LayoutOrder = toastCount
	toastLabel.Parent = toastHolder
	corner(toastLabel, 8)
	stroke(toastLabel, color or MINT, 1.5)

	local siblings = {}
	for _, child in ipairs(toastHolder:GetChildren()) do
		if child:IsA("TextLabel") then
			table.insert(siblings, child)
		end
	end
	if #siblings > 4 then
		local oldest = siblings[1]
		for _, child in ipairs(siblings) do
			if child.LayoutOrder < oldest.LayoutOrder then
				oldest = child
			end
		end
		oldest:Destroy()
	end

	task.delay(3.4, function()
		if toastLabel then
			toastLabel:Destroy()
		end
	end)
end

local flashTween = nil

local function flashScreen(color, strength)
	if flashTween then
		flashTween:Cancel()
	end
	flashFrame.BackgroundColor3 = color
	flashFrame.BackgroundTransparency = 1 - math.clamp(strength or 0.25, 0, 1)
	flashTween = TweenService:Create(flashFrame, TweenInfo.new(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { BackgroundTransparency = 1 })
	flashTween:Play()
end

local function shakeCamera(intensity, duration)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not humanoid then
		return
	end
	local base = humanoid.CameraOffset
	task.spawn(function()
		local elapsed = 0
		while elapsed < duration do
			if not humanoid.Parent or humanoid.Health <= 0 then
				return
			end
			local step = math.min(0.03, duration - elapsed)
			humanoid.CameraOffset = base + Vector3.new(
				(math.random() - 0.5) * intensity,
				(math.random() - 0.5) * intensity,
				(math.random() - 0.5) * intensity
			)
			task.wait(step)
			elapsed = elapsed + step
		end
		if humanoid.Parent then
			humanoid.CameraOffset = base
		end
	end)
end

local function pulseCombo()
	comboScale.Scale = 1.7
	TweenService:Create(comboScale, TweenInfo.new(0.3, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = 1 }):Play()
end

local function render()
	if not state then
		return
	end

	local shop = state.activeShop and Config.SHOP_BY_ID[state.activeShop]
	if shop and shop.accent then
		blendButton.BackgroundColor3 = shop.accent
		queueLabel.TextColor3 = shop.accent
	end

	cashLabel.Text = "Cash " .. fmtMoney(state.cash)
	levelLabel.Text = "Lv " .. state.level .. "  " .. (Config.LEVEL_TITLES[state.level] or "")
	if state.rushActive then
		phaseLabel.Text = "RUSH HOUR!  " .. formatTime(phaseRemaining)
		phaseLabel.TextColor3 = GOLD
	else
		phaseLabel.Text = (Config.PHASE_LABELS[state.phase] or state.phase) .. "  " .. formatTime(phaseRemaining)
		phaseLabel.TextColor3 = CREAM
	end
	queueLabel.Text = "Queue " .. state.queue .. "/" .. state.maxQueue
	trophyLabel.Text = "Trophies " .. state.achievementCount .. "/" .. #Config.ACHIEVEMENTS
	jobLabel.Text = "Job: " .. state.job
	repLabel.Text = "Rep " .. math.floor(state.reputation or 100)
	comboLabel.Text = (state.combo or 0) > 1 and ("Combo x" .. state.combo) or ""
	local preparing = state.phase == "PREP"
	openNowButton.Visible = preparing

	local lowerLevel = Config.LEVEL_XP[state.level] or 0
	local upperLevel = Config.LEVEL_XP[state.level + 1]
	local fraction = 1
	if upperLevel then
		fraction = math.clamp((state.xp - lowerLevel) / math.max(1, upperLevel - lowerLevel), 0, 1)
	end
	xpFill.Size = UDim2.new(fraction, 0, 1, 0)
	orderHint.TextColor3 = CREAM_DIM
	orderReward.TextColor3 = MINT_BRIGHT

	if state.order then
		orderHint.Text = "Blend at the blender"
		orderRecipe.Text = state.order.name
		orderCustomer.Text = "for " .. state.order.customer
		orderIngredients.Text = richIngredients(state.order.ingredients)
		orderReward.Text = "Pays " .. fmtMoney(state.order.price)
		local tag = nil
		if state.order.vip then
			tag = "VIP CUSTOMER - PAYS EXTRA"
		elseif state.special and state.special == state.order.name then
			tag = "DAILY SPECIAL - DOUBLE PAY"
		end
		if tag then
			orderSpecial.Text = tag
			orderSpecial.Visible = true
		else
			orderSpecial.Text = ""
			orderSpecial.Visible = false
		end
		local maxP = math.max(1, state.order.maxPatience or 1)
		local p = math.clamp(state.order.patience or maxP, 0, maxP)
		local ratio = p / maxP
		patienceBack.Visible = true
		patienceLabel.Visible = true
		patienceFill.Size = UDim2.new(ratio, 0, 1, 0)
		if ratio > 0.5 then
			patienceFill.BackgroundColor3 = MINT_BRIGHT
		elseif ratio > 0.25 then
			patienceFill.BackgroundColor3 = GOLD
		else
			patienceFill.BackgroundColor3 = ROSE
		end
		patienceLabel.Text = math.ceil(p) .. "s patience | serve fast for a speed tip"
		patienceLabel.TextColor3 = ratio > 0.5 and CREAM_DIM or ROSE
		takeButton.Visible = false
		orderHint.Visible = true
	else
		orderRecipe.Text = "No order yet"
		if state.phase == "SHIFT" then
			orderCustomer.Text = "Goal " .. (state.shiftPerfects or 0) .. "/" .. (state.shiftGoal or 5)
		else
			orderCustomer.Text = ""
		end
		orderIngredients.Text = "Walk to the counter and take an order."
		orderReward.Text = ""
		orderSpecial.Text = ""
		orderSpecial.Visible = false
		patienceBack.Visible = false
		patienceLabel.Visible = false
		takeButton.Visible = state.phase == "SHIFT"
		orderHint.Visible = false
	end

	updateTutorial()

	local mix = state.mix or {}
	local nextMixKey = table.concat(mix, "|") .. "#" .. tostring(state.luckyCharges or 0)
	if nextMixKey ~= mixKey then
		mixKey = nextMixKey
		if #mix == 0 then
			mixLabel.Text = "Empty - add fruit at the stations"
		else
			mixLabel.Text = richIngredients(mix)
		end
		luckyLabel.Text = (state.luckyCharges or 0) > 0 and "Lucky Blend ready" or ""
		updateLocalCup(mix)
	end

	renderResults()
	if shopPanel.Visible then
		local key = stateShopKey()
		if key ~= shopKey then
			renderShop()
		end
	end
end

local function renderJobs()
	jobsCurrent.Text = "You are the " .. (state and state.job or "Cashier") .. ". Reputation " .. math.floor((state and state.reputation) or 100) .. "  |  Combo x" .. ((state and state.combo) or 0) .. "  |  Streak " .. ((state and state.streak) or 0)
	if state and state.jobOfShift then
		jobsHint.Text = Config.JOB_HELP .. " Job of the shift: " .. state.jobOfShift .. " pays double."
	else
		jobsHint.Text = Config.JOB_HELP
	end
	for job, button in pairs(jobButtons) do
		if state and state.job == job then
			button.Text = "Current"
			button.BackgroundColor3 = PANEL_DARK
		else
			button.Text = "Take job"
			button.BackgroundColor3 = MINT
		end
	end
end

local function openJobs()
	jobsPanel.Visible = true
	shopPanel.Visible = false
	helpPanel.Visible = false
	fruitPanel.Visible = false
	renderJobs()
end

local function closeJobs()
	jobsPanel.Visible = false
end

local function openFruit()
	fruitPanel.Visible = true
	shopPanel.Visible = false
	helpPanel.Visible = false
	jobsPanel.Visible = false
end

local function closeFruit()
	fruitPanel.Visible = false
end

local function openShop()
	shopPanel.Visible = true
	helpPanel.Visible = false
	jobsPanel.Visible = false
	fruitPanel.Visible = false
	if shopTab == "Trophies" then
		globalRequest:FireServer()
	end
	renderShop()
end

local function closeShop()
	shopPanel.Visible = false
end

local function toggleHelp()
	helpPanel.Visible = not helpPanel.Visible
	if helpPanel.Visible then
		shopPanel.Visible = false
		jobsPanel.Visible = false
		fruitPanel.Visible = false
	end
end

local function updateLayout()
	local camera = workspace.CurrentCamera
	local viewport = camera and camera.ViewportSize or Vector2.new(1280, 720)
	local narrow = viewport.X < 760
	local portrait = viewport.Y > viewport.X
	orderCard.Size = narrow and UDim2.new(0.48, -12, 0, 240) or UDim2.new(0, 250, 0, 240)
	if portrait then
		bottomBar.Size = UDim2.new(0.86, 0, 0, 92)
		bottomBar.Position = UDim2.new(0.5, 0, 1, -112)
	elseif narrow then
		bottomBar.Size = UDim2.new(0.62, 0, 0, 84)
		bottomBar.Position = UDim2.new(0.5, 0, 1, -10)
	else
		bottomBar.Size = UDim2.new(0, 520, 0, 92)
		bottomBar.Position = UDim2.new(0.5, 0, 1, -12)
	end
	toastHolder.Size = narrow and UDim2.new(0.46, 0, 0, 200) or UDim2.new(0, 360, 0, 200)
	if viewport.X < 460 then
		clearButton.Size = UDim2.new(0, 70, 0, 34)
		blendButton.Size = UDim2.new(0, 110, 0, 34)
	else
		clearButton.Size = UDim2.new(0, 96, 0, 34)
		blendButton.Size = UDim2.new(0, 140, 0, 34)
	end
	shopPanel.Size = UDim2.new(0, math.min(560, viewport.X - 28), 0, math.min(460, viewport.Y - 64))
	helpPanel.Size = UDim2.new(0, math.min(520, viewport.X - 28), 0, math.min(340, viewport.Y - 64))
	jobsPanel.Size = UDim2.new(0, math.min(460, viewport.X - 28), 0, math.min(340, viewport.Y - 64))
	fruitPanel.Size = UDim2.new(0, math.min(480, viewport.X - 28), 0, math.min(360, viewport.Y - 64))
	resultsPanel.Size = UDim2.new(0, math.min(420, viewport.X - 28), 0, math.min(270, viewport.Y - 64))
	menuCard.Size = UDim2.new(0, math.min(600, viewport.X - 28), 0, math.min(560, viewport.Y - 40))
	menuButton.Position = UDim2.new(1, -106, 1, (viewport.X < 560 or portrait) and -206 or -112)
end

local function action(_, inputState)
	if inputState ~= Enum.UserInputState.Begin then
		return Enum.ContextActionResult.Pass
	end
	if UserInputService:GetFocusedTextBox() then
		return Enum.ContextActionResult.Pass
	end
	return nil
end

local function bindAction(name, keys, callback)
	ContextActionService:BindAction(name, function(_, inputState)
		if action(_, inputState) then
			return Enum.ContextActionResult.Pass
		end
		callback()
		return Enum.ContextActionResult.Sink
	end, false, table.unpack(keys))
end

takeButton.Activated:Connect(function()
	takeEvent:FireServer()
end)
openNowButton.Activated:Connect(function()
	startShiftEvent:FireServer()
end)
blendButton.Activated:Connect(function()
	blendEvent:FireServer()
end)
clearButton.Activated:Connect(function()
	clearEvent:FireServer()
end)
shopButton.Activated:Connect(openShop)
helpButton.Activated:Connect(toggleHelp)
jobsButton.Activated:Connect(function()
	if jobsPanel.Visible then
		closeJobs()
	else
		openJobs()
	end
end)
fruitButton.Activated:Connect(function()
	if fruitPanel.Visible then
		closeFruit()
	else
		openFruit()
	end
end)
shopClose.Activated:Connect(closeShop)
jobsClose.Activated:Connect(closeJobs)
fruitClose.Activated:Connect(closeFruit)
helpClose.Activated:Connect(function()
	helpPanel.Visible = false
end)
resultsShopButton.Activated:Connect(openShop)
resultsMenuButton.Activated:Connect(openMenu)
menuButton.Activated:Connect(openMenu)
menuCloseX.Activated:Connect(closeMenu)
menuStart.Activated:Connect(function()
	if state and state.phase == "PREP" then
		startShiftEvent:FireServer()
	end
	closeMenu()
end)
menuHelp.Activated:Connect(function()
	closeMenu()
	helpPanel.Visible = true
	shopPanel.Visible = false
	jobsPanel.Visible = false
	fruitPanel.Visible = false
end)
upgradeTab.Activated:Connect(function()
	shopTab = "Upgrades"
	renderShop()
end)
looksTab.Activated:Connect(function()
	shopTab = "Looks"
	renderShop()
end)
trophyTab.Activated:Connect(function()
	shopTab = "Trophies"
	globalRequest:FireServer()
	renderShop()
end)
soundButton.Activated:Connect(function()
	sfxOn = not sfxOn
	sfxGroup.Volume = sfxOn and Config.SFX_VOLUME or 0
	musicGroup.Volume = sfxOn and Config.MUSIC_VOLUME or 0
	soundButton.Text = sfxOn and "Sound: On" or "Sound: Off"
	if sfxOn then
		playClick(1.1)
	end
end)
tutorialButton.Activated:Connect(function()
	forceTutorial = true
	forceServed = state and state.served or 0
	forceUpgrades = state and countPlayerUpgrades(state) or 0
	tutorialResetEvent:FireServer()
	helpPanel.Visible = false
end)
skipTutorialButton.Activated:Connect(function()
	forceTutorial = false
	tutorialDoneEvent:FireServer()
	helpPanel.Visible = false
end)

bindAction("SmoothieTake", { Enum.KeyCode.T, Enum.KeyCode.ButtonY }, function()
	takeEvent:FireServer()
end)
bindAction("SmoothieBlend", { Enum.KeyCode.B, Enum.KeyCode.ButtonB }, function()
	blendEvent:FireServer()
end)
bindAction("SmoothieClear", { Enum.KeyCode.C, Enum.KeyCode.ButtonL2 }, function()
	clearEvent:FireServer()
end)
bindAction("SmoothieShop", { Enum.KeyCode.U, Enum.KeyCode.ButtonL1 }, function()
	if shopPanel.Visible then
		closeShop()
	else
		openShop()
	end
end)
bindAction("SmoothieHelp", { Enum.KeyCode.H, Enum.KeyCode.ButtonR1 }, function()
	toggleHelp()
end)
bindAction("SmoothieJobs", { Enum.KeyCode.J, Enum.KeyCode.ButtonR3 }, function()
	if jobsPanel.Visible then
		closeJobs()
	else
		openJobs()
	end
end)
bindAction("SmoothieFruit", { Enum.KeyCode.F, Enum.KeyCode.ButtonX }, function()
	if fruitPanel.Visible then
		closeFruit()
	else
		openFruit()
	end
end)
bindAction("SmoothieOpenNow", { Enum.KeyCode.G }, function()
	if state and state.phase == "PREP" then
		startShiftEvent:FireServer()
	end
end)

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.KeyCode == Enum.KeyCode.Escape then
		if menuPanel.Visible then
			closeMenu()
		elseif shopPanel.Visible then
			closeShop()
		elseif helpPanel.Visible then
			helpPanel.Visible = false
		elseif jobsPanel.Visible then
			closeJobs()
		elseif fruitPanel.Visible then
			closeFruit()
		else
			openMenu()
		end
	elseif input.KeyCode == Enum.KeyCode.M then
		if shopPanel.Visible then
			closeShop()
		elseif helpPanel.Visible then
			helpPanel.Visible = false
		elseif jobsPanel.Visible then
			closeJobs()
		elseif fruitPanel.Visible then
			closeFruit()
		end
	end
end)

stateEvent.OnClientEvent:Connect(function(newState)
	state = newState
	phaseRemaining = newState.phaseTime or 0
	if newState.saveEnabled == false and not saveWarned then
		saveWarned = true
		toast("Progress saving is off. Turn on API services in Studio.", ROSE)
	end
	if newState.phase ~= lastPhase then
		lastPhase = newState.phase
		if newState.phase == "PREP" then
			toast("Get ready! The shop opens in a moment.", GOLD)
		end
	end
	render()
	if jobsPanel.Visible then
		renderJobs()
	end
	if menuPanel.Visible then
		local sig = menuSignature()
		if sig ~= menuKey then
			menuKey = sig
			renderMenu()
		end
	end
end)

notifyEvent.OnClientEvent:Connect(function(text, color)
	toast(text, color)
end)

juiceEvent.OnClientEvent:Connect(function(kind, value)
	if kind == "serve" then
		shakeCamera(0.16 + math.min(value or 1, 6) * 0.03, 0.16)
		pulseCombo()
		flashScreen(MINT_BRIGHT, 0.16)
		playClick(1.25)
	elseif kind == "lucky" then
		shakeCamera(0.24, 0.22)
		flashScreen(GOLD, 0.28)
		playClick(1.5)
	elseif kind == "level" then
		shakeCamera(0.3, 0.3)
		flashScreen(GOLD, 0.34)
	elseif kind == "rush" then
		flashScreen(GOLD, 0.24)
	end
end)

openShopEvent.OnClientEvent:Connect(function()
	openShop()
end)

globalEvent.OnClientEvent:Connect(function(items)
	globalTop = items or {}
	if shopPanel.Visible and shopTab == "Trophies" then
		renderShop()
	end
end)

RunService.RenderStepped:Connect(function(delta)
	if not state then
		return
	end
	phaseRemaining = math.max(0, phaseRemaining - delta)
	if state.rushActive then
		phaseLabel.Text = "RUSH HOUR!  " .. formatTime(phaseRemaining)
		phaseLabel.TextColor3 = GOLD
	else
		phaseLabel.Text = (Config.PHASE_LABELS[state.phase] or state.phase) .. "  " .. formatTime(phaseRemaining)
		phaseLabel.TextColor3 = CREAM
	end
	if resultsPanel.Visible then
		resultsCountdown.Text = "Next shift in " .. math.max(0, math.ceil(phaseRemaining)) .. "s"
	end
end)

local camera = workspace.CurrentCamera
if camera then
	camera:GetPropertyChangedSignal("ViewportSize"):Connect(updateLayout)
end
workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(function()
	updateLayout()
	local current = workspace.CurrentCamera
	if current then
		current:GetPropertyChangedSignal("ViewportSize"):Connect(updateLayout)
	end
end)

buildLocalCup()
globalRequest:FireServer()
updateLayout()
render()

if menuPanel.Visible then
	setControlsEnabled(false)
end

if Config.MUSIC_ID ~= "" then
	local track = Instance.new("Sound")
	track.Name = "LocalShopMusic"
	track.SoundId = Config.MUSIC_ID
	track.Looped = true
	track.Volume = Config.MUSIC_VOLUME
	track.SoundGroup = musicGroup
	track.Parent = SoundService
	track:Play()
else
	task.spawn(function()
		local melody = { 1, 1.122, 1.26, 1.5, 1.68, 1.5, 1.26, 1.122, 1.26, 1.5, 1.68, 1.89 }
		local harmony = { 0.76, 0.84, 0.95, 1.13, 1.26, 1.13, 0.95, 0.84 }
		local bass = { 0.5, 0.5, 0.63, 0.63, 0.56, 0.56, 0.5, 0.5 }
		local function play(pitch, volume)
			if not sfxOn then
				return
			end
			local sound = Instance.new("Sound")
			sound.SoundId = Config.SOUNDS.ui
			sound.Volume = volume
			sound.PlaybackSpeed = pitch
			sound.SoundGroup = musicGroup
			sound.Parent = SoundService
			sound:Play()
			task.delay(0.6, function()
				if sound then
					sound:Destroy()
				end
			end)
		end
		while true do
			local rush = state and state.rushActive
			local beat = rush and 0.26 or 0.4
			for index, pitch in ipairs(melody) do
				task.wait(beat)
				play(pitch, 0.5)
				if index % 2 == 0 then
					play(harmony[((index - 1) % #harmony) + 1], 0.22)
				end
				if index % 4 == 1 then
					play(bass[((index - 1) % #bass) + 1], 0.38)
				end
			end
			task.wait(rush and 3 or 5)
		end
	end)
end
