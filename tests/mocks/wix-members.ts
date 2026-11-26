// Test double for @wix/members: the "signed-in member" is whatever the test puts in globalThis.__member.
export const members = {
  async getCurrentMember() {
    const m = (globalThis as any).__member;
    if (!m) throw new Error("no member session");
    return { member: m };
  },
};
