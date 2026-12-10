#!/usr/bin/env node
/**
 * build-gdevelop-starter.js (A3404)
 *
 * The six GDevelop workshops download a README-only reference. Write a real,
 * openable GDevelop 5 project (a blank scene with a camera layer) so the learner
 * can double-click the .json and continue in GDevelop. Structure matches the
 * official GDevelop example projects (gdVersion 5.6, GDevelop JS platform).
 *
 * Run: node scripts/build-gdevelop-starter.js [--check]
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const OUTDIR = path.join(ROOT, 'downloads');
const CHECK = process.argv.includes('--check');

const PROJECTS = {
  'gdevelop-adventure-workshop': { name: 'Adventure Starter', w: 960, h: 540 },
  'gdevelop-platformer-workshop': { name: 'Platformer Starter', w: 960, h: 540 },
  'gdevelop-pointclick-workshop': { name: 'Point and Click Starter', w: 800, h: 600 },
  'gdevelop-pong-workshop': { name: 'Pong Starter', w: 800, h: 600 },
  'gdevelop-shooter-workshop': { name: 'Shooter Starter', w: 960, h: 540 },
  'gdevelop-snake-workshop': { name: 'Snake Starter', w: 800, h: 600 }
};

function uuidFor(id) {
  const h = crypto.createHash('md5').update('jvds-gdevelop:' + id).digest('hex');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20, 32);
}

function buildProject(id, cfg) {
  return {
    firstLayout: '',
    gdVersion: { build: 280, major: 5, minor: 6, revision: 0 },
    properties: {
      adaptGameResolutionAtRuntime: true,
      antialiasingMode: 'MSAA',
      antialisingEnabledOnMobile: false,
      folderProject: false,
      orientation: 'landscape',
      packageName: 'com.example.gamename',
      pixelsRounding: false,
      projectUuid: uuidFor(id),
      scaleMode: 'linear',
      sizeOnStartupMode: 'adaptWidth',
      templateSlug: '',
      useDeprecatedZeroAsDefaultZOrder: true,
      version: '1.0.0',
      name: cfg.name,
      description: 'A GDevelop starter project from JVDesignStudio.',
      author: '',
      windowWidth: cfg.w,
      windowHeight: cfg.h,
      latestCompilationDirectory: '',
      maxFPS: 60,
      minFPS: 20,
      verticalSync: false,
      platformSpecificAssets: {},
      loadingScreen: {
        backgroundColor: 0,
        backgroundFadeInDuration: 0.2,
        backgroundImageResourceName: '',
        gdevelopLogoStyle: 'light',
        logoAndProgressFadeInDuration: 0.2,
        logoAndProgressLogoFadeInDelay: 0.2,
        minDuration: 1.5,
        progressBarColor: 16777215,
        progressBarHeight: 20,
        progressBarMaxWidth: 200,
        progressBarMinWidth: 40,
        progressBarWidthPercent: 30,
        showGDevelopSplash: true,
        showProgressBar: true
      },
      watermark: { placement: 'bottom-left', showWatermark: true },
      authorIds: [],
      authorUsernames: [],
      categories: [],
      playableDevices: ['keyboard', 'mobile'],
      extensionProperties: [],
      platforms: [{ name: 'GDevelop JS platform' }],
      currentPlatform: 'GDevelop JS platform'
    },
    resources: { resources: [], resourceFolders: [] },
    objects: [],
    objectsGroups: [],
    variables: [],
    layouts: [
      {
        b: 209,
        disableInputWhenNotFocused: true,
        mangledName: 'NewScene',
        name: 'NewScene',
        oglFOV: 90,
        oglZNear: 1,
        oglZFar: 1000,
        standardSortMethod: true,
        stopSoundsOnStartup: true,
        title: '',
        uiSettings: {
          grid: false, gridType: 'rectangular', gridWidth: 32, gridHeight: 32,
          gridOffsetX: 0, gridOffsetY: 0, gridColor: 15790320, zoomFactor: 1, windowMask: false
        },
        objects: [],
        objectsGroups: [],
        variables: [],
        instances: [],
        instancesFolder: '',
        behaviorsSharedData: [],
        effects: [],
        layers: [
          {
            name: '',
            visibility: true,
            cameras: [
              {
                defaultSize: true, defaultViewport: true, height: 0,
                viewportBottom: 1, viewportLeft: 0, viewportRight: 1, viewportTop: 0, width: 0
              }
            ],
            effects: []
          }
        ],
        events: []
      }
    ],
    externalEvents: [],
    eventsFunctionsExtensions: [],
    externalLayouts: [],
    externalSourceFiles: []
  };
}

function main() {
  let changed = 0;
  for (const id of Object.keys(PROJECTS)) {
    const json = JSON.stringify(buildProject(id, PROJECTS[id]), null, 2) + '\n';
    const out = path.join(OUTDIR, id + '-starter.json');
    let have = '';
    try { have = fs.readFileSync(out, 'utf8'); } catch {}
    if (CHECK) {
      if (have !== json) { console.log('  [FAIL] ' + path.basename(out) + ' is missing or out of date'); process.exitCode = 1; }
    } else if (have !== json) {
      fs.writeFileSync(out, json);
      changed++;
    }
  }
  if (CHECK) {
    if (!process.exitCode) console.log('  [PASS] GDevelop starters in sync (' + Object.keys(PROJECTS).length + ' projects)');
    return;
  }
  console.log('  [OK] wrote GDevelop starters (' + Object.keys(PROJECTS).length + ' projects, ' + changed + ' changed)');
}

if (require.main === module) main();
module.exports = { PROJECTS, buildProject };
