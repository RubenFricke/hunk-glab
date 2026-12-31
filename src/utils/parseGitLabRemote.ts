import parseGitLabProject, {
  type GitLabProject,
} from './parseGitLabProject.ts';

/** The scp-like form Git uses for SSH: `git@gitlab.com:group/project.git`. */
const SCP_REMOTE = /^(?:[^@/:\s]+@)?gitlab\.com:([^\s]+)$/i;
const REMOTE_PROTOCOLS = new Set(['https:', 'ssh:', 'git:']);

/**
 * Reads the gitlab.com project a Git remote points at. The URL parser omits the
 * default HTTPS port (443) but keeps SSH port 22.
 *
 * @param remote - The remote URL, as `git remote get-url` prints it.
 * @returns The project, or null when the remote is not a gitlab.com project.
 */
const parseGitLabRemote = (remote: string): GitLabProject | null => {
  try {
    let path: string | undefined;
    if (remote.includes('://')) {
      const url = new URL(remote);
      const isDefaultSshPort = url.protocol === 'ssh:' && url.port === '22';
      if (
        !REMOTE_PROTOCOLS.has(url.protocol) ||
        url.hostname !== 'gitlab.com' ||
        (url.port && !isDefaultSshPort) ||
        url.search ||
        url.hash
      ) {
        return null;
      }

      path = url.pathname.replace(/^\//, '');
    } else {
      path = SCP_REMOTE.exec(remote)?.[1];
      if (path === undefined) {
        return null;
      }
    }

    const project = parseGitLabProject(path.replace(/\.git$/i, ''));
    return project.kind === 'path' ? project : null;
  } catch {
    return null;
  }
};

export default parseGitLabRemote;
