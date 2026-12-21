// author: Walter Linhares
// created: 2026-12-20
// modified: 2026-12-20
import { isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * loads the pinned Playwright module from an explicit environment path.
 * relative paths are rejected so test execution never depends on the cwd.
 * @returns the loaded Playwright module
 * @throws when the configured absolute module path is missing or unavailable
 */
async function loadPlaywright() {
	const modulePath = process.env.PLAYWRIGHT_MODULE_PATH;
	if (!modulePath || !isAbsolute(modulePath)) {
		throw new Error(
			"set PLAYWRIGHT_MODULE_PATH to the Playwright 1.56.1 module",
		);
	}
	return import(pathToFileURL(modulePath).href);
}

export const { chromium } = await loadPlaywright();
