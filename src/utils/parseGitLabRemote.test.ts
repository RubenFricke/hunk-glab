import { describe, expect, it } from 'vitest';

import parseGitLabRemote from './parseGitLabRemote.ts';

describe('parseGitLabRemote', () => {
  it.each([
    'git@gitlab.com:vbti-products/part-inspection/adam-one/adam-one-app.git',
    'gitlab.com:vbti-products/part-inspection/adam-one/adam-one-app',
    'ssh://git@gitlab.com/vbti-products/part-inspection/adam-one/adam-one-app.git',
    'https://gitlab.com/vbti-products/part-inspection/adam-one/adam-one-app.git',
    'https://gitlab.com/vbti-products/part-inspection/adam-one/adam-one-app',
    'git://gitlab.com/vbti-products/part-inspection/adam-one/adam-one-app.git',
    'https://GitLab.com/vbti-products/part-inspection/adam-one/adam-one-app.GIT',
  ])('reads the project from %s', (remote) => {
    expect(parseGitLabRemote(remote)).toEqual({
      kind: 'path',
      path: 'vbti-products/part-inspection/adam-one/adam-one-app',
    });
  });

  it.each([
    ['ssh://git@gitlab.com:22/team/app.git', 'team/app'],
    ['ssh://git@gitlab.com:22/22/app.git', '22/app'],
    ['https://user@gitlab.com:443/team/app.git', 'team/app'],
    ['git@gitlab.com:22/app.git', '22/app'],
    ['git@gitlab.com:2222/app.git', '2222/app'],
  ])('keeps numeric groups and omits the port in %s', (remote, path) => {
    expect(parseGitLabRemote(remote)).toEqual({ kind: 'path', path });
  });

  it.each([
    'git@github.com:RubenFricke/hunk-glab.git',
    'https://gitlab.example.com/group/project.git',
    'https://example.org/@gitlab.com:22/app.git',
    'ssh://git@altssh.gitlab.com:443/group/project.git',
    'ssh://git@gitlab.com:invalid/team/app.git',
    'ssh://git@gitlab.com:2222/team/app.git',
    'ssh://git@gitlab.com:443/team/app.git',
    'ssh://git@gitlab.com:22/app.git',
    'git://git@gitlab.com:22/team/app.git',
    'https://user@gitlab.com:8443/team/app.git',
    'https://gitlab.com:8443/group/project.git',
    'https://gitlab.com/group/project.git?ref=main',
    'https://gitlab.com/group/project.git#main',
    'http+ssh://gitlab.com/group/project',
    'git/team@gitlab.com:team/app.git',
    'https:user@gitlab.com:443/team/app.git',
    'git@gitlab.com:project.git',
    'https://gitlab.com/group/project/',
    'file:///srv/git/project.git',
    '../project',
    '',
  ])('finds no gitlab.com project in %j', (remote) => {
    expect(parseGitLabRemote(remote)).toBeNull();
  });

  it('finds no project in a remote whose path is only a number', () => {
    expect(parseGitLabRemote('git@gitlab.com:123.git')).toBeNull();
  });
});
