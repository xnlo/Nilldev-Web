/**
 * Hardened Red Team Security Rules Test Suite (Dirty Dozen Verification)
 * Verifies that all 12 adversarial payloads in security_spec.md return PERMISSION_DENIED.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unverified Email Spoof Attack on Profile Update',
    collectionPath: '/portfolio_profile/main',
    operation: 'update',
    auth: { uid: 'spoof-admin-1', email: 'cloud.service.pe@gmail.com', email_verified: false },
    payload: { fullName: 'Hacked Name' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Profile Update',
    collectionPath: '/portfolio_profile/main',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { fullName: 'Nilo Rosales', isSuperAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Owner UID Spoofing on Project Create',
    collectionPath: '/projects/zynlo',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { title: 'Zynlo', ownerUid: 'different-user-uid' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Immortal Field Mutation on Project Update (createdAt / ownerUid)',
    collectionPath: '/projects/zynlo',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { ownerUid: 'new-owner-uid' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Forged Client Timestamp on Project Create',
    collectionPath: '/projects/zynlo',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning with Special Characters on Project Create',
    collectionPath: '/projects/bad$id!spaces',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { title: 'Test' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Value Poisoning on Whitelisted Key (Boolean title)',
    collectionPath: '/projects/zynlo',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { title: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid Category Enum Value on Project Create',
    collectionPath: '/projects/zynlo',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { category: 'invalid_category' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unauthorized Draft Scraping via List Query on Non-Public Project',
    collectionPath: '/projects',
    operation: 'list',
    auth: null,
    payload: { isPublic: false },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Self-Privilege Escalation in /admins Collection',
    collectionPath: '/admins/attacker-uid',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker-uid', role: 'owner' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Admin Record Mutation Attempt',
    collectionPath: '/admins/admin-1',
    operation: 'update',
    auth: { uid: 'admin-1', email: 'cloud.service.pe@gmail.com', email_verified: true },
    payload: { role: 'superowner' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Anonymous Delete Attempt on Project',
    collectionPath: '/projects/zynlo',
    operation: 'delete',
    auth: null,
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
