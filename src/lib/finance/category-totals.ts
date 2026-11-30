export interface CategoryTotalPoint {
  name: string;
  value: number;
  [key: string]: string | number;
}

export function groupCategoryTotals(
  categories: readonly CategoryTotalPoint[],
  visibleCategoryCount: number,
  remainingLabel = "Demais categorias",
): CategoryTotalPoint[] {
  const visible = categories.slice(0, visibleCategoryCount);
  const remainingTotal = categories
    .slice(visibleCategoryCount)
    .reduce((total, category) => total + category.value, 0);

  return remainingTotal > 0
    ? [...visible, { name: remainingLabel, value: remainingTotal }]
    : visible;
}
