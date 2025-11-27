// code.js

figma.showUI(__html__, { width: 300, height: 220 });

const original = figma.currentPage.selection[0];

if (!original) {
  figma.notify("Select a layer first.");
  figma.closePlugin();
} else {
  (async () => {
    try {
      const baseName = original.name || "layer";

      // --- Render size (incl. shadow), rounded UP ---
      let width = null;
      let height = null;

      if ("absoluteRenderBounds" in original && original.absoluteRenderBounds) {
        const r = original.absoluteRenderBounds;
        width = Math.ceil(r.width);
        height = Math.ceil(r.height);
      } else if (
        "absoluteBoundingBox" in original &&
        original.absoluteBoundingBox
      ) {
        const r = original.absoluteBoundingBox;
        width = Math.ceil(r.width);
        height = Math.ceil(r.height);
      }

      // --- 1) Full version (icon + shadow) ---
      const fullImages = await Promise.all([
        original.exportAsync({ format: "PNG" }),
        original.exportAsync({
          format: "PNG",
          constraint: { type: "SCALE", value: 2 },
        }),
        original.exportAsync({
          format: "PNG",
          constraint: { type: "SCALE", value: 3 },
        }),
      ]);

      // --- 2) Shadow-only version (clone + almost-transparent fill) ---
      const shadowClone = original.clone();
      shadowClone.name = baseName + " shadow";

      if ("fills" in shadowClone) {
        const shadowBasePaint = {
          type: "SOLID",
          color: { r: 1, g: 1, b: 1 }, // white
          opacity: 0.01, // almost invisible but enough so shadow renders
        };
        shadowClone.fills = [shadowBasePaint];
      }
      if ("strokes" in shadowClone) {
        shadowClone.strokes = [];
      }
      shadowClone.visible = true;
      shadowClone.opacity = 1;

      const shadowImages = await Promise.all([
        shadowClone.exportAsync({ format: "PNG" }),
        shadowClone.exportAsync({
          format: "PNG",
          constraint: { type: "SCALE", value: 2 },
        }),
        shadowClone.exportAsync({
          format: "PNG",
          constraint: { type: "SCALE", value: 3 },
        }),
      ]);

      shadowClone.remove();

      // --- Send both sets to UI ---
      figma.ui.postMessage({
        type: "ready",
        name: baseName,
        width,
        height,
        fullImages: [1, 2, 3].map((scale, i) => ({
          scale,
          bytes: Array.from(fullImages[i]),
        })),
        shadowImages: [1, 2, 3].map((scale, i) => ({
          scale,
          bytes: Array.from(shadowImages[i]),
        })),
      });

      figma.notify(`Prepared exports for "${baseName}"`);
    } catch (err) {
      console.error("Export failed:", err);
      figma.notify("Export failed – check console.");
      figma.closePlugin();
    }
  })();
}

figma.ui.onmessage = (msg) => {
  if (msg.type === "close") {
    figma.closePlugin();
  }
};
