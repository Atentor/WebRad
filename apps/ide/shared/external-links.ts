export const EXTERNAL_LINKS = {
  atentor: 'https://atentor.com',
  restgo: 'https://restgo.atentor.com',
  webrad: 'https://webrad.atentor.com',
  documentation: 'https://webrad.atentor.com/docs',
  issues: 'https://github.com/Atentor/WebRad/issues',
  githubRegister:
    'https://github.com/settings/apps/new?url=https%3A%2F%2Fwebrad.atentor.com&public=false&webhook_active=false&contents=write&actions=write&workflows=write',
  githubDevice: 'https://github.com/login/device',
  githubInstallations: 'https://github.com/settings/installations',
  githubNewRepository: 'https://github.com/new',
  npmPublishing: 'https://docs.npmjs.com/trusted-publishers/',
} as const;

export type ExternalLinkTarget = keyof typeof EXTERNAL_LINKS;
