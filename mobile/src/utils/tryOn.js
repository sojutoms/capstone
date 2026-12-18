export const watchPreviews = [
  { id: "seiko", name: "Seiko Diver", file: "SeikoDiver.deepar" },
  { id: "omega", name: "Omega Seamaster", file: "OmegaSeamaster.deepar" },
];

export function getTryOn(product, previewId) {
  const category = product?.category?.toLowerCase();
  const preview = watchPreviews.find(w => w.id === previewId);
  const isWatch = !!preview || category === "watch" || category === "watches" || product?.type === "watch";
  const customEffect = product?.model3d?.deeparEffect?.trim();
  const defaultWatch = /\bomega\b/i.test(`${product?.brand || ""} ${product?.name || ""}`)
    ? watchPreviews[1] : watchPreviews[0];
  return {
    isWatch,
    hasWatchChoices: isWatch && !customEffect,
    effectFile: customEffect || (isWatch ? (preview || defaultWatch).file : null),
  };
}
