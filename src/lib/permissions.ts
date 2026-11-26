// Who may do what. Pure (no Wix imports) so it is unit-tested; enforced on the server by staff.ts.
export type Role = "admin" | "editor";

/** Actions and the roles allowed to perform them. Editors prepare; admins publish and govern. */
export const CAN = {
  view: ["admin", "editor"],
  edit: ["admin", "editor"],
  submit: ["admin", "editor"],
  approve: ["admin"],
  publish: ["admin"],
  schedule: ["admin"],
  unpublish: ["admin"],
  archive: ["admin"],
  delete: ["admin"],
  settings: ["admin"],
  staff: ["admin"],
} as const satisfies Record<string, readonly Role[]>;
export type Action = keyof typeof CAN;

export const can = (staff: { role: Role } | null, action: Action) => !!staff && (CAN[action] as readonly Role[]).includes(staff.role);
