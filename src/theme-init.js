try {
  var savedTheme = localStorage.getItem("bytesize.theme");
  document.documentElement.dataset.theme = savedTheme === "dark" ? "dark" : "light";
} catch (e) {
  document.documentElement.dataset.theme = "light";
}
