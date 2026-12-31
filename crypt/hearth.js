// The large bowl's main flame is 2.18 m above the floor, the small
// brazier's 1.42 m. Place the same forged tripod and shadow at both scales.
export const onTripod = e => ({...e, s:(e.s ?? 1)*2.18/1.42});
