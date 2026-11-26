// Test double for @wix/essentials: elevation is a pass-through; the in-memory store has no permissions.
export const auth = { elevate: <T>(fn: T) => fn };
