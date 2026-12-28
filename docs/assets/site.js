// The theme button. The page itself reads the choice before it is drawn (default.html).
const page = document.documentElement;
const themeButton = document.getElementById("theme");
const deviceDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (page.dataset.theme ? page.dataset.theme === "dark" : deviceDark.matches);
const nameThemeButton = () => {
  themeButton.title = isDark() ? themeButton.dataset.light : themeButton.dataset.dark;
  themeButton.setAttribute("aria-label", themeButton.title);
};
themeButton.addEventListener("click", () => {
  page.dataset.theme = isDark() ? "light" : "dark";
  nameThemeButton();
  // Refused in some private windows: the choice then lasts as long as the page.
  try { localStorage.setItem("theme", page.dataset.theme); } catch {}
});
deviceDark.addEventListener("change", nameThemeButton);
nameThemeButton();
themeButton.hidden = false;

// The menu of a phone: closed by a second tap, a link chosen, or Escape.
const menu = document.getElementById("menu");
const openMenu = (open) => menu.setAttribute("aria-expanded", open);
menu.addEventListener("click", () => openMenu(menu.getAttribute("aria-expanded") === "false"));
document.querySelector(".header").addEventListener("click", (event) => event.target.closest("a") && openMenu(false));
document.querySelector(".header").addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || menu.getAttribute("aria-expanded") === "false") return;
  openMenu(false);
  menu.focus();
});

// The five steps: without this script, cards that lead to five passages; with it, tabs.
const cards = document.querySelector(".step-cards");
if (cards) {
  const tabs = [...cards.children];
  const steps = [...document.querySelectorAll(".step")];
  const dots = [...document.querySelectorAll(".dots span")];
  const show = (shown) => {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", i === shown);
      tab.tabIndex = i === shown ? 0 : -1;
      steps[i].hidden = i !== shown;
      dots[i].classList.toggle("current", i === shown);
    });
  };
  const wrap = (i) => (i + tabs.length) % tabs.length;

  cards.setAttribute("role", "tablist");
  tabs.forEach((tab, i) => {
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", steps[i].id);
    steps[i].setAttribute("role", "tabpanel");
    steps[i].setAttribute("aria-labelledby", tab.id);
    steps[i].querySelector(".step-arrows").hidden = false;
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      show(i);
    });
    tab.addEventListener("keydown", (event) => {
      const next = { ArrowLeft: wrap(i - 1), ArrowRight: wrap(i + 1), Home: 0, End: tabs.length - 1, " ": i }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      show(next);
      tabs[next].focus();
    });
    for (const arrow of steps[i].querySelectorAll("[data-move]")) {
      arrow.addEventListener("click", () => {
        const next = wrap(i + Number(arrow.dataset.move));
        show(next);
        // The arrow clicked is now hidden: the focus goes to the same one of the step shown.
        steps[next].querySelector(`[data-move="${arrow.dataset.move}"]`).focus();
      });
    }
  });
  show(1);
}

// The guide: the passage a link leads to is unfolded, the search box finds its titles, a screenshot opens large.
const guide = document.querySelector(".guide article");
if (guide) {
  const reveal = (passage) => {
    for (let parent = passage; parent; parent = parent.parentElement) if (parent.tagName === "DETAILS") parent.open = true;
    passage.scrollIntoView();
  };
  const revealAddress = () => {
    const passage = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (passage) reveal(passage);
  };
  addEventListener("hashchange", revealAddress);
  revealAddress();

  const box = document.getElementById("guide-search");
  const results = guide.querySelector(".results");
  const plain = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  let entries;
  // One entry per title: a chapter, a section, or a folded block, each with the text under it.
  const readEntries = () =>
    [...guide.querySelectorAll(".chapter h2, .chapter h3, .chapter summary")].map((title) => {
      let text = title.textContent;
      if (title.tagName === "H3") for (let next = title.nextElementSibling; next && next.tagName !== "H3"; next = next.nextElementSibling) text += " " + next.textContent;
      else text = title.parentElement.textContent;
      const chapter = title.closest(".chapter").querySelector("h2");
      return { passage: title.tagName === "SUMMARY" ? title.parentElement : title, title: title.textContent.trim(), chapter: title === chapter ? "" : chapter.textContent, key: plain(title.textContent), text: plain(text) };
    });
  const search = () => {
    const words = plain(box.value).split(/\s+/).filter(Boolean);
    results.hidden = words.length === 0;
    if (results.hidden) return;
    entries ??= readEntries();
    const inTitle = (entry) => words.filter((word) => entry.key.includes(word)).length;
    const found = entries
      .filter((entry) => words.every((word) => entry.text.includes(word)))
      .sort((a, b) => inTitle(b) - inTitle(a) || a.text.length - b.text.length)
      .slice(0, 8);
    results.replaceChildren(
      ...found.map((entry) => {
        const button = document.createElement("button");
        button.type = "button";
        button.append(entry.title, Object.assign(document.createElement("small"), { textContent: entry.chapter }));
        button.addEventListener("click", () => {
          box.value = "";
          results.hidden = true;
          reveal(entry.passage);
        });
        return button;
      }),
    );
    if (found.length === 0) results.append(Object.assign(document.createElement("p"), { textContent: box.dataset.none }));
  };
  box.addEventListener("input", search);
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    box.value = "";
    search();
  });
  box.parentElement.hidden = false;

  // Without this script, a screenshot is a link to its file.
  const large = Object.assign(document.createElement("dialog"), { className: "large" });
  large.append(document.createElement("img"));
  large.addEventListener("click", () => large.close());
  document.body.append(large);
  guide.addEventListener("click", (event) => {
    const link = event.target.closest(".zoom");
    if (!link) return;
    event.preventDefault();
    Object.assign(large.firstChild, { src: link.href, alt: link.firstChild.alt });
    large.showModal();
  });
}
