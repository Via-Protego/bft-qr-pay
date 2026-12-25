/* app/static/receipt.js -- receipt page logic (moved out of receipt.html so
   the CSP can forbid inline scripts). */
/* Fetch the receipt by id from the URL query string and render it.
   Ownership is enforced server-side: the API only returns receipts
   belonging to the signed-in account's session cookie. */
const id = new URLSearchParams(location.search).get("id");

const money = (c) => "$" + (c / 100).toFixed(2);

/* v1.1.0 SECURITY: HTML-escape dynamic values before innerHTML
   insertion (defense-in-depth XSS hardening; refs: v1.0.0). */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

(async function render() {
  if (!id) {
    document.getElementById("receipt-body").textContent = "Missing receipt id.";
    return;
  }
  const res = await fetch("/api/receipts/" + encodeURIComponent(id));
  if (!res.ok) {
    document.getElementById("receipt-body").textContent =
      res.status === 401 ? "Sign in first (open the rider app)." : "Receipt not found.";
    return;
  }
  const [{ receipt: r, ticket }, me] = await Promise.all([
    res.clone().json(),
    fetch("/api/me").then((m) => m.json()),
  ]);
  const rows = [
    ["Receipt number", esc(r.id)],
    ["Date", esc(new Date(r.created_at).toLocaleString())],
    ["Customer", esc(me.signed_in ? me.email : "—")],
    ["Type", `<span class="badge ${esc(r.type)}">${esc(r.type)}</span>`],
    ["Description", esc(r.description)],
    ["Payment method", esc(r.method)],
    ["Status", `<span class="badge ${esc(r.status)}">${esc(r.status)}</span>`],
    ["Total", `<strong>${money(r.amount_cents)}</strong>`],
  ];
  if (ticket) {
    rows.push(["Ticket", esc(ticket.id)]);
    rows.push(["Fare product", esc(ticket.product_name)]);
    rows.push(["Ticket status", `<span class="badge ${esc(ticket.status)}">${esc(ticket.status)}</span>`]);
    rows.push(["Rides remaining", ticket.rides_remaining === null ? "Unlimited" : ticket.rides_remaining]);
    rows.push(["Valid until", new Date(ticket.expires_at).toLocaleString()]);
  }
  document.getElementById("receipt-body").innerHTML = `
    <table style="margin-top:8px">
      ${rows.map(([k, v]) => `<tr><td style="color:var(--muted);width:160px">${k}</td><td>${v}</td></tr>`).join("")}
    </table>
    <p style="margin-top:16px;font-size:12px">
      Ben Franklin Transit · 1000 W Columbia Dr, Kennewick, WA 99336 · bft.org<br>
      Keep this receipt as proof of payment. Fares are non-transferable.
    </p>`;
})();

document.getElementById("btn-print").addEventListener("click", () => window.print());
