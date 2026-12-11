-- Smoothie Squad recipes. The order of the fruit does not matter.
local Recipes = {}

Recipes.list = {
	{ name = "Berry Blast", tier = 1, price = 15, ingredients = { "Strawberry", "Banana", "Milk" } },
	{ name = "Mango Sunrise", tier = 1, price = 18, ingredients = { "Mango", "Orange", "Milk" } },
	{ name = "Green Glow", tier = 1, price = 20, ingredients = { "Kiwi", "Banana", "Strawberry" } },
	{ name = "Tropical Twist", tier = 2, price = 22, ingredients = { "Mango", "Orange", "Kiwi" } },
	{ name = "Blue Lagoon", tier = 2, price = 24, ingredients = { "Blueberry", "Coconut", "Lime" } },
	{ name = "Sunset Cooler", tier = 3, price = 26, ingredients = { "Mango", "Lime", "Coconut" } },
	{ name = "Pineapple Punch", tier = 1, price = 20, ingredients = { "Pineapple", "Orange", "Lime" } },
	{ name = "Peach Melba", tier = 2, price = 22, ingredients = { "Peach", "Raspberry", "Milk" } },
	{ name = "Raspberry Ripple", tier = 1, price = 18, ingredients = { "Raspberry", "Banana", "Milk" } },
	{ name = "Island Dream", tier = 3, price = 28, ingredients = { "Pineapple", "Coconut", "Peach" } },
	{ name = "Sunrise Smoothie", tier = 1, price = 18, ingredients = { "Banana", "Mango", "Orange" } },
	{ name = "Berry Banana", tier = 1, price = 20, ingredients = { "Blueberry", "Banana", "Strawberry" } },
	{ name = "Peach Paradise", tier = 2, price = 24, ingredients = { "Peach", "Pineapple", "Orange" } },
	{ name = "Coco Lime Cooler", tier = 1, price = 20, ingredients = { "Coconut", "Lime", "Milk" } },
}

Recipes.byName = {}
Recipes.names = {}
Recipes.ingredientSet = {}

for _, recipe in ipairs(Recipes.list) do
	Recipes.byName[recipe.name] = recipe
	table.insert(Recipes.names, recipe.name)
	for _, item in ipairs(recipe.ingredients) do
		Recipes.ingredientSet[item] = true
	end
end

function Recipes.label(recipe)
	return table.concat(recipe.ingredients, " + ")
end

function Recipes.isIngredient(name)
	return type(name) == "string" and Recipes.ingredientSet[name] == true
end

function Recipes.findByIngredients(mix)
	local wanted = {}
	for _, item in ipairs(mix) do
		table.insert(wanted, item)
	end
	table.sort(wanted)

	for _, recipe in ipairs(Recipes.list) do
		local target = {}
		for _, item in ipairs(recipe.ingredients) do
			table.insert(target, item)
		end
		table.sort(target)

		if #target == #wanted then
			local same = true
			for i = 1, #target do
				if target[i] ~= wanted[i] then
					same = false
					break
				end
			end
			if same then
				return recipe
			end
		end
	end
	return nil
end

function Recipes.maxTierForLevel(level)
	local tiers = { 1, 3, 6 }
	local maxTier = 1
	for index, threshold in ipairs(tiers) do
		if (level or 1) >= threshold then
			maxTier = index
		end
	end
	return maxTier
end

function Recipes.random(rng, maxTier)
	local cap = maxTier or 99
	local pool = {}
	for _, recipe in ipairs(Recipes.list) do
		if (recipe.tier or 1) <= cap then
			table.insert(pool, recipe)
		end
	end
	if #pool == 0 then
		pool = Recipes.list
	end
	return pool[rng:NextInteger(1, #pool)]
end

return Recipes
