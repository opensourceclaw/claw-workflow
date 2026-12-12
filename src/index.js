/**
 * Claw Workflow — module entry point.
 *
 * THIS IS A PLACEHOLDER, NOT PRODUCT CODE.
 *
 * The repository currently holds planning documents only: docs/roadmaps carries
 * the v0.1 plan, the v0.1.0→v0.3.0 architecture roadmap, and the standalone
 * open-source launch plan. src/ was scaffolded but is empty.
 *
 * The module exists because `devclaw init` requires every repository in a
 * deployment to expose a plugin manifest with a resolvable build entry. It does
 * not indicate that Claw Workflow ships as an OpenClaw plugin — plugin, library,
 * CLI and service all remain open until the architecture roadmap is settled.
 *
 * When the real implementation starts, replace this file.
 */

"use strict";

const PROJECT = "claw-workflow";
const VERSION = "0.0.0";
const STATUS = "planning-not-implemented";

/**
 * Report what this module is. Deliberately returns status rather than doing any
 * work, so nothing can mistake the placeholder for a capability.
 */
function describe() {
  return {
    project: PROJECT,
    version: VERSION,
    status: STATUS,
    note:
      "Placeholder entry required by devclaw init. Claw Workflow has planning " +
      "documents only; see docs/roadmaps.",
    capabilities: [],
  };
}

module.exports = { describe, PROJECT, VERSION, STATUS };