import type { UserRole } from '@/types';

export type Permission =
  | 'browse:public'
  | 'wishlist:manage'
  | 'booking:create_own'
  | 'booking:cancel_own'
  | 'review:create'
  | 'creator:publish_reel'
  | 'affiliate:view_links'
  | 'partner:apply'
  | 'support:view_tickets'
  | 'moderation:review_content'
  | 'admin:manage_platform'
  | 'super_admin:manage_roles';

/**
 * Reference permission matrix for future server-side RBAC enforcement.
 * NEVER rely on client-side checks alone in PRODUCTION mode.
 */
export const ROLE_PERMISSION_MATRIX: Record<UserRole, Permission[]> = {
  guest: ['browse:public', 'partner:apply'],
  traveller: ['browse:public', 'wishlist:manage', 'booking:create_own', 'booking:cancel_own', 'review:create', 'partner:apply'],
  creator: ['browse:public', 'wishlist:manage', 'booking:create_own', 'booking:cancel_own', 'review:create', 'creator:publish_reel', 'partner:apply'],
  affiliate: ['browse:public', 'wishlist:manage', 'booking:create_own', 'affiliate:view_links', 'partner:apply'],
  partner_applicant: ['browse:public', 'wishlist:manage', 'partner:apply'],
  support: ['browse:public', 'support:view_tickets'],
  moderator: ['browse:public', 'moderation:review_content'],
  admin: ['browse:public', 'support:view_tickets', 'moderation:review_content', 'admin:manage_platform'],
  super_admin: [
    'browse:public',
    'wishlist:manage',
    'booking:create_own',
    'booking:cancel_own',
    'review:create',
    'creator:publish_reel',
    'affiliate:view_links',
    'partner:apply',
    'support:view_tickets',
    'moderation:review_content',
    'admin:manage_platform',
    'super_admin:manage_roles',
  ],
};

export function hasDemoPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSION_MATRIX[role]?.includes(permission) ?? false;
}
