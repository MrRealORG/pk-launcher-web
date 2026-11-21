// One place for every outside link. Change these and rebuild.
export const LINKS = {
  // Downloads: the launcher's GitHub Releases (latest release).
  releases: 'https://github.com/MrRealORG/PK-Launcher/releases/latest',
  // Bug reports: public issue form on this website's repo (the launcher repo is private,
  // so its issue tracker isn't reachable for players). Point at the launcher repo once it's public.
  issues: 'https://github.com/MrRealORG/pk-launcher-web/issues/new',
  issueTemplate: 'bug_report.yml',
};
// Read at runtime to switch platform buttons on when release assets exist (needs a public repo).
export const REPO_API = 'https://api.github.com/repos/MrRealORG/PK-Launcher/releases/latest';
// Version shown until a public release says otherwise.
export const VERSION = '1.4.0';
