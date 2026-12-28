export function qsSnap({ attr = "data-qs-snap", offsetY = 0 } = {}) {
  const selector = `[${CSS.escape(attr)}]`;
  const probe = document.createElement("div");
  probe.style.cssText =
    "all:initial;position:fixed;top:0;left:0;visibility:hidden;width:var(--qs-px,1px);height:0";
  document.body.append(probe);

  const effects = new Map();
  let frame = 0;
  function snapAll() {
    frame = 0;
    const unit = probe.getBoundingClientRect().width || 1;
    const targets = new Map();
    for (const el of document.querySelectorAll(selector)) {
      let { left, top, width, height } = el.getBoundingClientRect();
      if (!width && !height) continue;

      // Rects include last frame's offsets, even on ancestors that lost their marker.
      let parent;
      for (let node = el; node; node = node.parentElement) {
        const old = effects.get(node);
        if (old) {
          left -= old.dx;
          top -= old.dy;
        }
        parent ??= targets.get(node);
      }

      // Each target includes all ancestor movement. Only apply the remainder.
      const x = Math.round(left / unit) * unit - left;
      const y = Math.round(top / unit) * unit + offsetY - top;
      const dx = x - (parent?.x ?? 0);
      const dy = y - (parent?.y ?? 0);
      const inline = getComputedStyle(el).display === "inline";
      targets.set(el, { x, y, dx, dy, inline });
    }

    for (const [el, old] of effects) {
      const next = targets.get(el);
      if (next && old.dx === next.dx && old.dy === next.dy && old.inline === next.inline) continue;
      old.animation.cancel();
      effects.delete(el);
    }
    for (const [el, { dx, dy, inline }] of targets) {
      if (effects.has(el) || (!dx && !dy)) continue;
      const key = inline
        ? { position: "relative", left: `${dx}px`, top: `${dy}px` }
        : { translate: `${dx}px ${dy}px` };
      const animation = el.animate([{ ...key, offset: 1, composite: "add" }], { fill: "forwards" });
      effects.set(el, { dx, dy, inline, animation });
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
    for (const { animation } of effects.values()) animation.cancel();
    effects.clear();
    probe.remove();
  };
}
