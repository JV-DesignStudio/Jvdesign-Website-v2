import { liveConfig, gameState, touchInput, gameTheme, themeInt, themeHex, _themeData, _lcDefaults, _clearTouchInput } from '../src/arcade-maker/liveConfig.js';
import { GameAudio } from '../src/arcade-maker/GameAudio.js';
import { GENRE_LIST, GENRE_DESCS, GENRE_ICONS, GENRE_LABELS, GENRE_QUALITY, GENRE_QUALITY_LABELS, GENRE_HOOKS, GENRE_VARIANT_OF, GENRE_RECOMMENDED } from '../src/arcade-maker/genres.js';
import { ACH_TOAST } from '../src/arcade-maker/achievements.js';
import { ArcadeBus } from '../src/arcade-maker/bus.js';
import * as SaveState from '../src/arcade-maker/SaveState.js';
import * as LevelData from '../src/arcade-maker/LevelData.js';
import * as UIController from '../src/arcade-maker/UIController.js';
import * as Engine from '../src/arcade-maker/Engine.js';
import * as WorkerSandbox from '../src/arcade-maker/WorkerSandbox.js';
import * as AssetPipeline from '../src/arcade-maker/AssetPipeline.js';
import * as SingleFileExporter from '../src/arcade-maker/SingleFileExporter.js';
import * as CanvasRecorder from '../src/arcade-maker/CanvasRecorder.js';
import * as Chiptune from '../src/arcade-maker/Chiptune.js';
// The modules export clean names; the classic code below still reads the old
// underscore-prefixed globals, so those aliases are published too.
const _GENRE_DESCS = GENRE_DESCS, _GENRE_ICONS = GENRE_ICONS, _ACH_TOAST = ACH_TOAST, _GENRE_QUALITY = GENRE_QUALITY;
Object.assign(window, { liveConfig, gameState, touchInput, gameTheme, themeInt, themeHex, _themeData, _lcDefaults, _clearTouchInput, GameAudio, GENRE_LIST, GENRE_DESCS, GENRE_ICONS, GENRE_LABELS, GENRE_QUALITY, GENRE_QUALITY_LABELS, GENRE_HOOKS, GENRE_VARIANT_OF, GENRE_RECOMMENDED, ACH_TOAST, _GENRE_DESCS, _GENRE_ICONS, _ACH_TOAST, _GENRE_QUALITY, ArcadeBus, SaveState, LevelData, UIController, Engine, WorkerSandbox, AssetPipeline, SingleFileExporter, CanvasRecorder, Chiptune, GENRE_DIMS: Engine.GENRE_DIMS, ARC_NEXT: UIController.ARC_NEXT });
