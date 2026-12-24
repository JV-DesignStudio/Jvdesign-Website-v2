#!/usr/bin/env node
// A3835: archived. The real content moved to tests/archive/canvas-checkstep-case.js.
//
// This stub exists only so file-existence gates and link checks keep resolving
// the historical path. The behaviour it guarded (CW.checkStep case-sensitivity
// on canvas workshop pages, A1350) no longer exists: wave 1-4 workshops now
// load CW_CONFIG with canvas:false and the preview iframe is gone. The
// replacement coverage lives in tests/workshop-post-canvas-suite.js, which
// drives every step's own solution through the live engine on every dynamic
// post-canvas workshop page at 1440 and 390.
//
// Do not restore this test: rewrite it against the post-canvas engine instead
// if the case-sensitivity guard returns.
console.log('A3835: canvas-checkstep-case retired. See tests/archive/canvas-checkstep-case.js and tests/workshop-post-canvas-suite.js.');
process.exit(0);
