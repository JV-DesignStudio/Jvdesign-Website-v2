-- Step on the Buy Pad to open the upgrade and looks shop.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local pad = script.Parent
local signal = ReplicatedStorage:WaitForChild("SmoothiePadSignal")
local cooldown = {}

pad.Touched:Connect(function(hit)
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	if not player or cooldown[player] then
		return
	end
	cooldown[player] = true
	pad.BrickColor = BrickColor.new("Bright green")
	signal:Fire(player, "OpenShop")
	task.delay(1, function()
		cooldown[player] = nil
		pad.BrickColor = BrickColor.new("Bright blue")
	end)
end)
