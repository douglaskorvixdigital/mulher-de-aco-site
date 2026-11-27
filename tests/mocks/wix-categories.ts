// Test double for @wix/categories: category assignments are recorded, nothing is sent.
export const categoryCalls: any[] = [];
export const categories = {
  async bulkAddItemToCategories(item: any, o: any) { categoryCalls.push(["add", item, o]); return {}; },
  async bulkRemoveItemFromCategories(item: any, o: any) { categoryCalls.push(["remove", item, o]); return {}; },
};
