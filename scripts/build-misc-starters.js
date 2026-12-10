#!/usr/bin/env node
/**
 * build-misc-starters.js (A3405)
 *
 * The last few single-workshop guides can still ship a real artifact:
 *  - python-game-builder: a runnable Pygame "Dodge & Collect" starter.
 *  - gml_shooter_trainer_project: the real GML event scripts for a GameMaker
 *    space shooter.
 *  - cpp-tower-defence-builder: a runnable SFML C++ starter (CMake project).
 * (The fidget-toy workshop reuses the existing STL model, handled by the
 * download resolver override.)
 *
 * Run: node scripts/build-misc-starters.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { makeZip } = require('./lib/zip');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, 'downloads');
const CHECK = process.argv.includes('--check');

const PY_README = `Dodge & Collect - Python + Pygame starter
JVDesignStudio - https://jvdesignstudio.co.uk/workshops/python-game-builder.html

A small, runnable game you can change.

SETUP
  pip install pygame
  python dodge_collect.py

WHAT TO CHANGE
  - WIDTH, HEIGHT and FPS at the top
  - speed of the paddle (player.x -= 6)
  - spawn rate (next_spawn = 700)
  - colours (pygame.draw.rect)

Catch the gems, dodge the bombs. Open the workshop for the step-by-step build.
`;

const PY_CODE = `"""Dodge & Collect - a Python + Pygame starter (JVDesignStudio).

Move the paddle with Left/Right or A/D. Catch the falling gems, dodge the bombs.
Run: pip install pygame ; python dodge_collect.py
"""
import pygame
import random
import sys

WIDTH, HEIGHT = 300, 380
FPS = 60

pygame.init()
screen = pygame.display.set_mode((WIDTH, HEIGHT))
pygame.display.set_caption("Dodge & Collect")
clock = pygame.time.Clock()
font = pygame.font.SysFont(None, 24)

player = pygame.Rect(WIDTH // 2 - 25, HEIGHT - 34, 50, 16)
items = []
score = 0
next_spawn = 0
running = True


def spawn():
    kind = "gem" if random.random() < 0.7 else "bomb"
    x = random.randint(10, WIDTH - 24)
    items.append({"rect": pygame.Rect(x, -16, 14, 14), "kind": kind, "speed": random.randint(2, 4)})


while running:
    dt = clock.tick(FPS)
    for event in pygame.event.get():
        if event.type == pygame.QUIT:
            running = False

    keys = pygame.key.get_pressed()
    if keys[pygame.K_LEFT] or keys[pygame.K_a]:
        player.x -= 6
    if keys[pygame.K_RIGHT] or keys[pygame.K_d]:
        player.x += 6
    player.clamp_ip(screen.get_rect())

    next_spawn -= dt
    if next_spawn <= 0:
        spawn()
        next_spawn = 700

    for item in items[:]:
        item["rect"].y += item["speed"]
        if item["rect"].colliderect(player):
            score += 1 if item["kind"] == "gem" else -1
            if score < 0:
                score = 0
            items.remove(item)
        elif item["rect"].top > HEIGHT:
            items.remove(item)

    screen.fill((18, 22, 34))
    for item in items:
        colour = (90, 220, 180) if item["kind"] == "gem" else (220, 90, 90)
        pygame.draw.rect(screen, colour, item["rect"], border_radius=4)
    pygame.draw.rect(screen, (240, 234, 214), player, border_radius=6)
    screen.blit(font.render("Score: %d" % score, True, (240, 234, 214)), (8, 8))
    pygame.display.flip()

pygame.quit()
sys.exit()
`;

const GML_README = `Space Shooter - GameMaker (GML) starter scripts
JVDesignStudio - https://jvdesignstudio.co.uk/workshops/gml_shooter_trainer_project.html

Create the objects in GameMaker and paste each file into the matching event.

  obj_player   Create  -> obj_player_Create.gml
  obj_player   Step    -> obj_player_Step.gml
  obj_bullet   Create  -> obj_bullet_Create.gml
  obj_bullet   Step    -> obj_bullet_Step.gml
  obj_enemy    Step    -> obj_enemy_Step.gml

Put obj_player and obj_enemy in a room. Set obj_bullet as the player's bullet.
Press Space to fire and the arrow keys to move.
`;

const GML_FILES = {
  'obj_player_Create.gml': `/// @description set up the player
move_speed = 5;
fire_delay = 12;
fire_timer = 0;
`,
  'obj_player_Step.gml': `/// @description move and shoot
var _left = keyboard_check(vk_left) || keyboard_check(ord("A"));
var _right = keyboard_check(vk_right) || keyboard_check(ord("D"));
x += (_right - _left) * move_speed;
x = clamp(x, 16, room_width - 16);

fire_timer -= 1;
if (keyboard_check_pressed(vk_space) && fire_timer <= 0) {
    instance_create_layer(x, y - 20, "Instances", obj_bullet);
    fire_timer = fire_delay;
}
`,
  'obj_bullet_Create.gml': `/// @description bullet setup
speed = 9;
direction = 90;
`,
  'obj_bullet_Step.gml': `/// @description remove when off screen
if (y < -20) instance_destroy();
`,
  'obj_enemy_Step.gml': `/// @description fall and clean up
y += 2;
if (y > room_height + 20) instance_destroy();
`
};

const CPP_README = `Tower Defence starter - C++ with SFML
JVDesignStudio - https://jvdesignstudio.co.uk/workshops/cpp-tower-defence-builder.html

A runnable SFML window with a player and a tower. Build it, run it, then add
towers and enemies in the workshop.

BUILD (needs CMake and SFML 2.5+)
  cmake -S . -B build
  cmake --build build
  ./build/tower

WHAT TO CHANGE
  - window size (sf::VideoMode(800, 600))
  - player speed (300.f)
  - draw more towers with another sf::RectangleShape
`;

const CPP_MAIN = `// Tower Defence starter (SFML). Build with CMake and add towers from here.
#include <SFML/Graphics.hpp>

int main() {
    sf::RenderWindow window(sf::VideoMode(800, 600), "Tower Defence Starter");
    window.setFramerateLimit(60);

    sf::RectangleShape player({40.f, 40.f});
    player.setFillColor(sf::Color(90, 200, 235));
    player.setPosition(380.f, 540.f);

    sf::RectangleShape tower({28.f, 48.f});
    tower.setFillColor(sf::Color(210, 180, 140));
    tower.setPosition(120.f, 200.f);

    sf::Clock clock;
    while (window.isOpen()) {
        sf::Event event;
        while (window.pollEvent(event)) {
            if (event.type == sf::Event::Closed) {
                window.close();
            }
        }

        float dt = clock.restart().asSeconds();
        if (sf::Keyboard::isKeyPressed(sf::Keyboard::Left)) {
            player.move(-300.f * dt, 0.f);
        }
        if (sf::Keyboard::isKeyPressed(sf::Keyboard::Right)) {
            player.move(300.f * dt, 0.f);
        }

        window.clear(sf::Color(24, 30, 40));
        window.draw(tower);
        window.draw(player);
        window.display();
    }
    return 0;
}
`;

const CPP_CMAKE = `cmake_minimum_required(VERSION 3.16)
project(TowerDefenceStarter CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(SFML 2.5 COMPONENTS graphics window system REQUIRED)

add_executable(tower main.cpp)
target_link_libraries(tower PRIVATE sfml-graphics sfml-window sfml-system)
`;

const PACKAGES = {
  'python-game-builder': [
    { name: 'README.txt', data: PY_README },
    { name: 'dodge_collect.py', data: PY_CODE }
  ],
  'gml_shooter_trainer_project': [
    { name: 'README.txt', data: GML_README },
    ...Object.keys(GML_FILES).map((n) => ({ name: n, data: GML_FILES[n] }))
  ],
  'cpp-tower-defence-builder': [
    { name: 'README.txt', data: CPP_README },
    { name: 'main.cpp', data: CPP_MAIN },
    { name: 'CMakeLists.txt', data: CPP_CMAKE }
  ]
};

function main() {
  let changed = 0;
  for (const id of Object.keys(PACKAGES)) {
    const buf = makeZip(PACKAGES[id]);
    const out = path.join(OUTDIR, id + '-starter.zip');
    let have = null;
    try { have = fs.readFileSync(out); } catch {}
    if (CHECK) {
      if (!have || !have.equals(buf)) { console.log('  [FAIL] ' + path.basename(out) + ' is missing or out of date'); process.exitCode = 1; }
    } else if (!have || !have.equals(buf)) {
      fs.writeFileSync(out, buf);
      changed++;
    }
  }
  if (CHECK) {
    if (!process.exitCode) console.log('  [PASS] misc starters in sync (' + Object.keys(PACKAGES).length + ' packages)');
    return;
  }
  console.log('  [OK] wrote misc starters (' + Object.keys(PACKAGES).length + ' packages, ' + changed + ' changed)');
}

if (require.main === module) main();
module.exports = { PACKAGES };
