export function qsSnap({ attr = "data-qs-snap", offsetY = 0 } = {}) {
  const selector = `[${CSS.escape(attr)}]`;
  const probe = document.createElement("div");
  probe.style.cssText =
    "all:initial;position:fixed;top:0;left:0;visibility:hidden;width:var(--qs-px,1px);height:0";
  document.body.append(probe);

  const effects = [];
  function clear() {
    for (const effect of effects) effect.cancel();
    effects.length = 0;
  }

  let frame = 0;
  function snapAll() {
    frame = 0;
    clear();
    const unit = probe.getBoundingClientRect().width || 1;
    // Parents must settle before their children measure the viewport gap.
    for (const el of document.querySelectorAll(selector)) {
      const { left, top, width, height } = el.getBoundingClientRect();
      if (!width && !height) continue;
      const dx = Math.round(left / unit) * unit - left;
      const dy = Math.round(top / unit) * unit + offsetY - top;
      if (!dx && !dy) continue;

      const style = getComputedStyle(el);
      const key = { offset: 1 };
      if (style.display === "inline" && ["static", "relative"].includes(style.position)) {
        const relative = style.position === "relative";
        key.position = "relative";
        key.left = `${(relative ? parseFloat(style.left) || 0 : 0) + dx}px`;
        key.top = `${(relative ? parseFloat(style.top) || 0 : 0) + dy}px`;
        key.right = key.bottom = "auto";
      } else {
        key.translate = `${dx}px ${dy}px`;
        key.composite = "add";
      }
      effects.push(el.animate([key], { fill: "forwards" }));
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(snapAll);
  }

  const mutations = new MutationObserver(schedule);
  mutations.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class", "style", attr],
  });
  const sizes = new ResizeObserver(schedule);
  sizes.observe(document.body);
  sizes.observe(probe);
  window.addEventListener("resize", schedule);
  document.addEventListener("scroll", schedule, true);
  document.fonts?.addEventListener("loadingdone", schedule);
  schedule();

  return () => {
    mutations.disconnect();
    sizes.disconnect();
    window.removeEventListener("resize", schedule);
    document.removeEventListener("scroll", schedule, true);
    document.fonts?.removeEventListener("loadingdone", schedule);
    cancelAnimationFrame(frame);
    clear();
    probe.remove();
  };
}
