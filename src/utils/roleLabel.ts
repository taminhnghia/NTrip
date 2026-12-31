import type { UserRole } from '@/types';

const ROLE_LABEL_KEY_MAP: Record<UserRole, string> = {
  guest: 'v90.roleGuest',
  traveller: 'v90.roleTraveller',
  creator: 'v90.roleCreator',
  affiliate: 'v90.roleAffiliate',
  partner_applicant: 'v90.rolePartnerApplicant',
  support: 'v90.roleSupport',
  moderator: 'v90.roleModerator',
  admin: 'v90.roleAdmin',
  super_admin: 'v90.roleSuperAdmin',
};

export function getRoleLabelKey(role?: string): string {
  if (role && role in ROLE_LABEL_KEY_MAP) {
    return ROLE_LABEL_KEY_MAP[role as UserRole];
  }
  return 'v90.roleTraveller';
}
