-- Smoothie Squad recipes. The order of the fruit does not matter.
local Recipes = {}

Recipes.list = {
	{ name = "Berry Blast", price = 15, ingredients = { "Strawberry", "Banana", "Milk" } },
	{ name = "Mango Sunrise", price = 18, ingredients = { "Mango", "Orange", "Milk" } },
	{ name = "Green Glow", price = 20, ingredients = { "Kiwi", "Banana", "Strawberry" } },
	{ name = "Tropical Twist", price = 22, ingredients = { "Mango", "Orange", "Kiwi" } },
	{ name = "Blue Lagoon", price = 24, ingredients = { "Blueberry", "Coconut", "Lime" } },
	{ name = "Sunset Cooler", price = 26, ingredients = { "Mango", "Lime", "Coconut" } },
	{ name = "Pineapple Punch", price = 20, ingredients = { "Pineapple", "Orange", "Lime" } },
	{ name = "Peach Melba", price = 22, ingredients = { "Peach", "Raspberry", "Milk" } },
	{ name = "Raspberry Ripple", price = 18, ingredients = { "Raspberry", "Banana", "Milk" } },
	{ name = "Island Dream", price = 28, ingredients = { "Pineapple", "Coconut", "Peach" } },
	{ name = "Sunrise Smoothie", price = 18, ingredients = { "Banana", "Mango", "Orange" } },
	{ name = "Berry Banana", price = 20, ingredients = { "Blueberry", "Banana", "Strawberry" } },
	{ name = "Peach Paradise", price = 24, ingredients = { "Peach", "Pineapple", "Orange" } },
	{ name = "Coco Lime Cooler", price = 20, ingredients = { "Coconut", "Lime", "Milk" } },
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

function Recipes.random(rng)
	return Recipes.list[rng:NextInteger(1, #Recipes.list)]
end

return Recipes
