/* TZERØ StoryWeave · Battles module (being built). */
(function () { const SW = window.SW;
  SW.module({ name: "battles", label: "Battles", key: "f", title: "Battle editor", shape: "50% 50% 8px 8px", init(sec) { this.sec = sec; }, show() { this.sec.replaceChildren(SW.dom.h("div", { class: "empty", style: { margin: "auto" } }, "Battle editor: coming in the next push.")); } });
})();
