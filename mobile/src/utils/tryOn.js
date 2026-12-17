export function getTryOn(product) {
  const category = product?.category?.toLowerCase();
  const isWatch = category === "watch" || category === "watches" || product?.type === "watch";
  const customEffect = product?.model3d?.deeparEffect?.trim();
  return {
    isWatch,
    usesSeiko: isWatch && !customEffect,
    effectFile: customEffect || (isWatch ? "SeikoDiver.deepar" : null),
  };
}
