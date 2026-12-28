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
