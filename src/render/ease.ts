export const easeOut = (amount: number) => 1 - (1 - Math.min(1, Math.max(0, amount))) ** 3
