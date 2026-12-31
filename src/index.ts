import { tmpdir } from 'node:os';

import type { HunkExtensionAPI } from 'hunkdiff/extension';

import createGlabCommand from './createGlabCommand.ts';
import createPatchStore from './createPatchStore.ts';
import GLAB_CLI_REFERENCE from './glabCliReference.ts';
import readGitCheckout from './readGitCheckout.ts';
import readGitOrigin from './readGitOrigin.ts';

const patches = createPatchStore(tmpdir());
let activeRegistrations = 0;

/**
 * Registers `hunk glab` with Hunk. On reload, Hunk registers the replacement
 * before the previous registration shuts down. Both need the same patches.
 *
 * @param hunk - The Hunk extension API.
 */
const glabExtension = (hunk: HunkExtensionAPI): void => {
  const { name, summary, usage } = GLAB_CLI_REFERENCE;
  hunk.registerCliCommand(
    { name, summary, usage },
    createGlabCommand({
      fetch,
      env: process.env,
      readOrigin: readGitOrigin,
      readCheckout: readGitCheckout,
      patches,
    }),
  );

  let closed = false;
  hunk.on('shutdown', () => {
    if (closed) {
      return;
    }

    closed = true;
    activeRegistrations -= 1;
    if (activeRegistrations === 0) {
      patches.cleanup();
    }
  });
  activeRegistrations += 1;
};

export default glabExtension;
