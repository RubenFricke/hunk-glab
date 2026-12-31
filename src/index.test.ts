import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import type {
  ExtensionEventContext,
  HunkExtensionAPI,
} from 'hunkdiff/extension';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFailed,
  vi,
} from 'vitest';

import glabExtension from './index.ts';
import recordCliContext from '../test/recordCliContext.ts';
import recordFetch from '../test/recordFetch.ts';
import respondWithMergeRequest from '../test/respondWithMergeRequest.ts';

const DIFF = 'diff --git a/a b/a\n';

describe('glabExtension', () => {
  beforeEach(() => {
    vi.stubEnv('GITLAB_TOKEN', undefined);
    vi.stubEnv('GITLAB_ACCESS_TOKEN', undefined);

    const respond = respondWithMergeRequest({
      path: 'gitlab-org/cli',
      iid: 4306,
      diff: DIFF,
    });
    vi.stubGlobal('fetch', recordFetch(respond).fetch);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const register = () => {
    const registerCliCommand = vi.fn<HunkExtensionAPI['registerCliCommand']>();
    const on = vi.fn<HunkExtensionAPI['on']>();
    const hunk: Partial<HunkExtensionAPI> = { registerCliCommand, on };
    glabExtension(hunk as HunkExtensionAPI);

    const run = registerCliCommand.mock.calls[0]?.[1];
    const stop = on.mock.calls.find(([event]) => event === 'shutdown')?.[1];
    if (!run || !stop) {
      throw new Error('Expected the glab command and a shutdown handler.');
    }

    const shutdown = () => stop({}, {} as ExtensionEventContext);
    onTestFailed(shutdown);
    return {
      shutdown,
      openPatch: async () => {
        const { ctx } = recordCliContext();
        const result = await run(
          ['mr', '4306', '--repo', 'gitlab-org/cli'],
          ctx,
        );
        if (result.kind !== 'delegate' || !result.argv[1]) {
          throw new Error('Expected a patch path.');
        }

        return result.argv[1];
      },
    };
  };

  it('keeps the patch until the replacement registration shuts down', async () => {
    const first = register();
    const patchPath = await first.openPatch();
    expect(await readFile(patchPath, 'utf8')).toBe(DIFF);

    const replacement = register();
    await first.shutdown();
    expect(await readFile(patchPath, 'utf8')).toBe(DIFF);

    await first.shutdown();
    expect(await readFile(patchPath, 'utf8')).toBe(DIFF);

    await replacement.shutdown();
    expect(existsSync(dirname(patchPath))).toBe(false);
  });

  it('ignores a late shutdown after the next session starts', async () => {
    const first = register();
    const firstPatch = await first.openPatch();
    await first.shutdown();
    expect(existsSync(dirname(firstPatch))).toBe(false);

    const next = register();
    const nextPatch = await next.openPatch();
    await first.shutdown();
    expect(await readFile(nextPatch, 'utf8')).toBe(DIFF);

    await next.shutdown();
    expect(existsSync(dirname(nextPatch))).toBe(false);
  });
});
