import { isRecord } from './errors';
import type {
  RestGoManageableUsersPage,
  RestGoPrivilege,
  RestGoPrivilegeAssignment,
} from './types';

/** Matches RestGo's printable Unicode tags, including case and interior spaces. */
export function isRestGoPrivilegeTag(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim() === value &&
    /^[\p{L}\p{M}\p{N}\p{P}\p{S} ]{1,16}$/u.test(value)
  );
}

export function isRestGoPrivilegeUserId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function isRestGoPrivilegeList(value: unknown): value is RestGoPrivilege[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item: unknown) =>
        isRecord(item) &&
        isRestGoPrivilegeTag(item.tag) &&
        typeof item.name === 'string' &&
        typeof item.description === 'string',
    )
  );
}

export function isRestGoPrivilegeAssignment(value: unknown): value is RestGoPrivilegeAssignment {
  return (
    isRecord(value) && isRestGoPrivilegeUserId(value.id) && isRestGoPrivilegeTag(value.privilegeTag)
  );
}

export function isRestGoManageableUsersPage(value: unknown): value is RestGoManageableUsersPage {
  return (
    isRecord(value) &&
    Array.isArray(value.data) &&
    value.data.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.email === 'string' &&
        typeof item.fullName === 'string' &&
        isRestGoPrivilegeAssignment(item),
    ) &&
    typeof value.page === 'number' &&
    Number.isInteger(value.page) &&
    value.page >= 1 &&
    typeof value.page_size === 'number' &&
    Number.isInteger(value.page_size) &&
    value.page_size >= 1 &&
    typeof value.has_more === 'boolean' &&
    isRestGoPrivilegeList(value.assignablePrivileges)
  );
}
