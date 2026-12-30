const preview = document.querySelector("#preview");
const quick = document.querySelector("#quick");
quick.onclick = () => {
  preview.elements.email.value = "zeadtest@gmail.com";
  preview.elements.password.value = "12345";
  preview.requestSubmit();
};
preview.onsubmit = (event) => {
  event.preventDefault();
  const error = document.querySelector("#denied");
  if (
    preview.elements.email.value.trim() !== "zeadtest@gmail.com" ||
    preview.elements.password.value !== "12345"
  ) {
    error.textContent = "بيانات التجربة غير صحيحة";
    return;
  }
  error.textContent = "";
  quick.disabled = true;
  try {
    sessionStorage.setItem("preview-3", "active");
    location.hash = "home";
  } catch {
    error.textContent = "اسمح بتخزين بيانات الجلسة ثم حاول مرة أخرى";
  } finally {
    quick.disabled = false;
  }
};
addEventListener("hashchange", () => {
  if (location.hash === "#start") {
    sessionStorage.removeItem("preview-3");
    preview.reset();
  }
});
// The local launcher's shortcut uses the same isolated preview form.
if (location.hash === "#zead") quick.click();
