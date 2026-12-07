#!/usr/bin/env node
// Build downloads/roblox-smoothie-shop.rbxlx from the checked-in Lua sources.
// The base place keeps the room and parts; this script replaces the code and adds
// the shared GameConfig module plus the client HUD LocalScript.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE = path.join(__dirname, 'base.rbxlx');
const SRC = path.join(__dirname, 'src');
const OUTPUT = path.join(ROOT, 'downloads', 'roblox-smoothie-shop.rbxlx');

const SOURCES = {
  ShopServer: 'ShopServer.lua',
  BuyPadScript: 'BuyPadScript.lua',
  LuckyPadScript: 'LuckyPadScript.lua',
  SmoothieRecipes: 'SmoothieRecipes.lua',
};

function hash(name, salt) {
  return crypto.createHash('sha256').update((salt || '') + ':' + name).digest('hex');
}

function refFor(name) {
  return 'RBX' + hash(name, 'ref').slice(0, 32);
}

function guidFor(name) {
  const h = hash(name, 'guid').toUpperCase();
  return '{' + h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20, 32) + '}';
}

function uidFor(name) {
  return hash(name, 'uid').slice(0, 32);
}

function findItemRange(xml, name) {
  const marker = '<string name="Name">' + name + '</string>';
  const index = xml.indexOf(marker);
  if (index < 0) {
    throw new Error('Could not find item named ' + name);
  }
  const start = xml.lastIndexOf('<Item class=', index);
  if (start < 0) {
    throw new Error('Could not find opening item for ' + name);
  }
  const end = xml.indexOf('</Item>', index);
  if (end < 0) {
    throw new Error('Could not find closing item for ' + name);
  }
  return { start, end: end + '</Item>'.length, block: xml.slice(start, end + '</Item>'.length) };
}

function readSource(file) {
  const source = fs.readFileSync(path.join(SRC, file), 'utf8');
  if (source.includes(']]>')) {
    throw new Error(file + ' contains ]]> which would break the XML CDATA block');
  }
  return source;
}

function replaceSource(xml, name, source) {
  const range = findItemRange(xml, name);
  let block = range.block;
  const start = block.indexOf('<ProtectedString name="Source">');
  const cdata = block.indexOf('<![CDATA[', start);
  const close = block.indexOf(']]></ProtectedString>', cdata);
  if (start < 0 || cdata < 0 || close < 0) {
    throw new Error('Could not find Source for ' + name);
  }
  const openEnd = cdata + '<![CDATA['.length;
  block = block.slice(0, openEnd) + source + block.slice(close);
  return xml.slice(0, range.start) + block + xml.slice(range.end);
}

function removeItem(xml, name) {
  const marker = '<string name="Name">' + name + '</string>';
  if (!xml.includes(marker)) {
    return xml;
  }
  const range = findItemRange(xml, name);
  return xml.slice(0, range.start) + xml.slice(range.end);
}

function cloneBlock(block, options) {
  let out = block;
  out = out.replace(/^<Item class="[^"]+" referent="[^"]+">/, function () {
    return '<Item class="' + options.className + '" referent="' + refFor(options.name) + '">';
  });
  out = out.replace(/<string name="Name">[^<]*<\/string>/, function () {
    return '<string name="Name">' + options.name + '</string>';
  });
  out = out.replace(/<ProtectedString name="Source">[\s\S]*?<\/ProtectedString>/, function () {
    return '<ProtectedString name="Source"><![CDATA[' + options.source + ']]></ProtectedString>';
  });
  out = out.replace(/<string name="ScriptGuid">\{[^}]+\}<\/string>/, function () {
    return '<string name="ScriptGuid">' + guidFor(options.name) + '</string>';
  });
  out = out.replace(/<UniqueId name="UniqueId">[^<]+<\/UniqueId>/, function () {
    return '<UniqueId name="UniqueId">' + uidFor(options.name) + '</UniqueId>';
  });
  if (options.removeRunContext) {
    out = out.replace(/\s*<token name="RunContext">\d+<\/token>/, '');
  }
  return out;
}

function insertAfterProperties(xml, parentName, childXml) {
  const marker = '<string name="Name">' + parentName + '</string>';
  const index = xml.indexOf(marker);
  if (index < 0) {
    throw new Error('Could not find parent service ' + parentName);
  }
  const start = xml.lastIndexOf('<Item class=', index);
  const propsEnd = xml.indexOf('</Properties>', start);
  if (propsEnd < 0) {
    throw new Error('Could not find </Properties> for ' + parentName);
  }
  const insertAt = propsEnd + '</Properties>'.length;
  return xml.slice(0, insertAt) + '\n\t\t' + childXml + xml.slice(insertAt);
}

function build() {
  const base = fs.readFileSync(BASE, 'utf8');
  if (!/<roblox\b[^>]*version="4"/.test(base)) {
    throw new Error('base.rbxlx is not a Roblox place file');
  }

  let xml = base;
  for (const [name, file] of Object.entries(SOURCES)) {
    xml = replaceSource(xml, name, readSource(file));
  }

  const recipeBlock = findItemRange(base, 'SmoothieRecipes').block;
  const configSource = readSource('GameConfig.lua');
  xml = removeItem(xml, 'GameConfig');
  const configBlock = cloneBlock(recipeBlock, {
    className: 'ModuleScript',
    name: 'GameConfig',
    source: configSource,
  });
  xml = insertAfterProperties(xml, 'ReplicatedStorage', configBlock);

  const serverBlock = findItemRange(xml, 'ShopServer').block;
  const clientSource = readSource('SmoothieClient.lua');
  xml = removeItem(xml, 'SmoothieClient');
  const clientBlock = cloneBlock(serverBlock, {
    className: 'LocalScript',
    name: 'SmoothieClient',
    source: clientSource,
    removeRunContext: true,
  });
  xml = insertAfterProperties(xml, 'StarterPlayerScripts', clientBlock);

  const openItems = (xml.match(/<Item class="/g) || []).length;
  const closeItems = (xml.match(/<\/Item>/g) || []).length;
  if (openItems !== closeItems) {
    throw new Error('Unbalanced Item tags: ' + openItems + ' open, ' + closeItems + ' close');
  }

  const scripts = (xml.match(/<Item class="Script"/g) || []).length;
  const localScripts = (xml.match(/<Item class="LocalScript"/g) || []).length;
  const modules = (xml.match(/<Item class="ModuleScript"/g) || []).length;
  if (scripts !== 3 || localScripts !== 1 || modules !== 2) {
    throw new Error('Unexpected script counts: ' + scripts + ' Script, ' + localScripts + ' LocalScript, ' + modules + ' ModuleScript');
  }

  return xml;
}

function main() {
  const check = process.argv.includes('--check');
  const xml = build();
  if (check) {
    const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
    if (current !== xml) {
      console.error('downloads/roblox-smoothie-shop.rbxlx is out of date. Run npm run build:smoothie.');
      process.exit(1);
    }
    console.log('PASS: roblox-smoothie-shop.rbxlx matches the checked-in sources');
    return;
  }
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, xml, 'utf8');
  console.log('Built downloads/roblox-smoothie-shop.rbxlx (' + xml.length + ' bytes)');
  console.log('Scripts: 3 server, 1 client, 2 modules');
}

if (require.main === module) {
  main();
}

module.exports = { build, OUTPUT, BASE, SRC, SOURCES };
