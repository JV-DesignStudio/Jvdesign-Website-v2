#!/usr/bin/env node
/**
 * build-minecraft-starter.js (A3400)
 *
 * The seven Minecraft mod workshops build one Fabric project called CrystalMod
 * (package com.example.crystalmod, Minecraft 1.21.1, Java 21). Their old
 * download was a README-only reference. This writes a real starter package for
 * each: the CrystalMod Java sources, fabric.mod.json, the crystal_gem item
 * model/lang/texture and a README that explains the one-time setup. The code
 * matches the workshops' own samples so the learner can open it and continue.
 *
 * Run: node scripts/build-minecraft-starter.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { makeZip } = require('./lib/zip');
const { makePng } = require('./lib/png');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, 'downloads');
const CHECK = process.argv.includes('--check');

const IDS = [
  'minecraft-first-item-mod',
  'minecraft-custom-block-mod',
  'minecraft-custom-food-mod',
  'minecraft-custom-tool-mod',
  'minecraft-custom-mob-mod',
  'minecraft-lucky-mod',
  'minecraft-mod-starter-files'
];

const CRYSTAL_MOD_JAVA = `package com.example.crystalmod;

import net.fabricmc.api.ModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class CrystalMod implements ModInitializer {

    public static final String MOD_ID = "crystalmod";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onInitialize() {
        ModItems.registerModItems();
        LOGGER.info("Crystal Mod loaded!");
    }
}
`;

const MOD_ITEMS_JAVA = `package com.example.crystalmod;

import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroups;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

public class ModItems {

    // Our Crystal Gem item
    public static final Item CRYSTAL_GEM = registerItem(
        "crystal_gem",
        new Item(new Item.Settings())
    );

    // Helper method to register an item
    private static Item registerItem(String name, Item item) {
        return Registry.register(Registries.ITEM,
            Identifier.of(CrystalMod.MOD_ID, name),
            item);
    }

    // Add Crystal Gem to the Ingredients creative tab
    public static void registerModItems() {
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.INGREDIENTS)
            .register(entries -> {
                entries.add(CRYSTAL_GEM);
            });
    }
}
`;

const FABRIC_MOD_JSON = `{
  "schemaVersion": 1,
  "id": "crystalmod",
  "version": "1.0.0",
  "name": "Crystal Mod",
  "description": "A crystal-themed mod starter: gems, then blocks, food, tools, a frog and a lucky block.",
  "authors": ["YourName"],
  "entrypoints": {
    "main": ["com.example.crystalmod.CrystalMod"]
  },
  "depends": {
    "fabricloader": ">=0.15.0",
    "fabric-api": "*",
    "minecraft": "~1.21.1",
    "java": ">=21"
  }
}
`;

const LANG_JSON = `{
  "item.crystalmod.crystal_gem": "Crystal Gem"
}
`;

const ITEM_MODEL_JSON = `{
  "parent": "item/generated",
  "textures": {
    "layer0": "crystalmod:item/crystal_gem"
  }
}
`;

const README = `Crystal Mod - starter project
JVDesignStudio - Minecraft mod workshops
Minecraft 1.21.1 - Fabric - Java 21 - package com.example.crystalmod

This package is the CrystalMod project your workshop builds. It already has the
Crystal Mod entry point and the Crystal Gem item. The workshop adds the rest
(blocks, food, tools, the crystal frog and the lucky block).

ONE-TIME SETUP
1. Install Java JDK 21 (adoptium.net/temurin/releases?version=21).
2. Install IntelliJ IDEA Community Edition.
3. Make the base project at fabricmc.net/develop/template with:
     Mod Name         = Crystal Mod
     Package Name     = com.example.crystalmod
     Minecraft Version = 1.21.1
     Use Kotlin       = OFF
   Download and unzip it, then open the folder in IntelliJ.
4. Copy the src/ folder from this package into the project, replacing the
   example files. Keep the template's build.gradle and gradle wrapper.
5. Open the Gradle panel and wait for the first sync to finish.
6. Back in the workshop: Episode 1, Step 5.

WHAT IS INCLUDED
  src/main/java/com/example/crystalmod/CrystalMod.java   mod entry point
  src/main/java/com/example/crystalmod/ModItems.java     item registration
  src/main/resources/fabric.mod.json                     mod metadata
  src/main/resources/assets/crystalmod/...               item model, name, texture

If Gradle cannot sync, check you are on Java 21 (File > Project Structure > SDK)
and regenerate the project from the template above. The code matches Fabric for
Minecraft 1.21.1.
`;

function crystalTexture() {
  // 16x16 gem: a cyan diamond with a lighter highlight.
  return makePng(16, 16, (x, y) => {
    const cx = 7.5, cy = 7.5;
    const d = Math.abs(x - cx) + Math.abs(y - cy);
    if (d > 6.5) return [0, 0, 0, 0];
    if (x < 8 && y < 8 && d > 2.5) return [140, 240, 255, 255];
    if (d > 5.5) return [20, 120, 150, 255];
    return [40, 200, 235, 255];
  });
}

function build(id) {
  const files = [
    { name: 'README.md', data: README },
    { name: 'src/main/java/com/example/crystalmod/CrystalMod.java', data: CRYSTAL_MOD_JAVA },
    { name: 'src/main/java/com/example/crystalmod/ModItems.java', data: MOD_ITEMS_JAVA },
    { name: 'src/main/resources/fabric.mod.json', data: FABRIC_MOD_JSON },
    { name: 'src/main/resources/assets/crystalmod/lang/en_us.json', data: LANG_JSON },
    { name: 'src/main/resources/assets/crystalmod/models/item/crystal_gem.json', data: ITEM_MODEL_JSON },
    { name: 'src/main/resources/assets/crystalmod/textures/item/crystal_gem.png', data: crystalTexture() }
  ];
  return makeZip(files);
}

function main() {
  let changed = 0;
  for (const id of IDS) {
    const buf = build(id);
    const out = path.join(OUTDIR, id + '-starter.zip');
    let have = null;
    try { have = fs.readFileSync(out); } catch {}
    if (CHECK) {
      if (!have || !have.equals(buf)) {
        console.log('  [FAIL] ' + path.basename(out) + ' is missing or out of date');
        process.exitCode = 1;
      }
    } else if (!have || !have.equals(buf)) {
      fs.writeFileSync(out, buf);
      changed++;
    }
  }
  if (CHECK) {
    if (!process.exitCode) console.log('  [PASS] Minecraft starters in sync (' + IDS.length + ' packages)');
    return;
  }
  console.log('  [OK] wrote Minecraft starters (' + IDS.length + ' packages, ' + changed + ' changed)');
}

if (require.main === module) main();
module.exports = { IDS, build };
