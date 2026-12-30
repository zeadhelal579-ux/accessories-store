const $ = (id) => document.getElementById(id);
const key = "preview-3";
const records = {};
let state = JSON.parse(sessionStorage.getItem(key + "-state") || "{}");
function select(label, values, id = "choice") {
  return (
    "<label>" +
    label +
    '<select id="' +
    id +
    '">' +
    values
      .map((x, i) => '<option value="' + i + '">' + x + "</option>")
      .join("") +
    "</select></label>"
  );
}
function act(title, id = "apply") {
  return '<button id="' + id + '">' + title + "</button>";
}
function card(title, value) {
  return "<article><b>" + title + "</b><br>" + value + "</article>";
}
function show(body) {
  $("task").innerHTML = body;
}
function save(note = "") {
  sessionStorage.setItem(key + "-state", JSON.stringify(state));
  render();
  $("notice").textContent = note;
}
function route() {
  const active =
    location.hash === "#home" && sessionStorage.getItem(key) === "active";
  $("desk").hidden = !active;
  $("welcome").hidden = active;
  if (active) render();
}
$("reset").onclick = () => {
  state = {};
  save("تمت إعادة الضبط");
};
addEventListener("hashchange", route);
addEventListener("DOMContentLoaded", route);
function render() {
  $("notice").textContent = "";
  const items = ["سوار", "قلادة", "خاتم"];
  const prices = [180, 240, 120];
  state.stock ??= [4, 3, 6];
  state.cart ??= [0, 0, 0];
  const amount = state.cart.reduce((a, n, i) => a + n * prices[i], 0);
  const fee = [35, 55][state.area ?? 0];
  show(
    select(
      "القطعة",
      items.map(
        (x, i) => x + " · " + prices[i] + " ج.م · متاح " + state.stock[i],
      ),
    ) +
      act("أضف للسلة") +
      card(
        "السلة",
        items.map((x, i) => x + " × " + state.cart[i]).join(" · ") +
          select(
            "التوصيل",
            ["القاهرة · 35 ج.م", "الإسكندرية · 55 ج.م"],
            "area",
          ) +
          "<br>الإجمالي " +
          (amount ? amount + fee : 0) +
          " جنيه",
      ) +
      act("تأكيد الطلب", "buy") +
      act("تفريغ السلة", "empty") +
      (state.total
        ? card(
            "الطلب رقم " + state.order + " · قيد التجهيز",
            state.total + " جنيه شامل التوصيل",
          )
        : ""),
  );
  $("choice").value = state.id ?? 0;
  $("area").value = state.area ?? 0;
  $("area").onchange = () => {
    state.area = +$("area").value;
    save();
  };
  $("apply").onclick = () => {
    const i = (state.id = +$("choice").value);
    if (state.stock[i] <= state.cart[i]) return save("الكمية غير متاحة");
    state.cart[i]++;
    save();
  };
  $("empty").onclick = () => {
    state.cart = [0, 0, 0];
    save();
  };
  $("buy").onclick = () => {
    if (!amount) return save("أضف قطعة أولًا");
    state.total = amount + fee;
    state.order = (state.order ?? 100) + 1;
    state.stock = state.stock.map((v, i) => v - state.cart[i]);
    state.cart = [0, 0, 0];
    save();
  };
}
