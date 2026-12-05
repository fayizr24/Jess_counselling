import { database } from "../../../lib/booking-store";
import { getNamecheapConfiguration, sendNamecheapEmail } from "../../../lib/namecheap-email";

const contactMethods = new Set(["WhatsApp", "Botim", "Skype", "Google Meet", "Zoom", "Other (please specify)"]);
const subject = "Incomplete appointment attempt";

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site !== "same-origin") return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 8192) {
    return new Response(null, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return new Response(null, { status: 400 });
  }

  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const id = field("attempt id");
  const name = field("name");
  const age = Number(field("age"));
  const reference = field("booking id");
  const method = field("contact method");
  const details = field("contact details");

  if (!/^[0-9a-f-]{36}$/i.test(id) || !name || name.length > 200 ||
      !Number.isInteger(age) || age < 18 || age > 75 || reference.length > 100 ||
      !contactMethods.has(method) || !details || details.length > 300) {
    return new Response(null, { status: 400 });
  }

  try {
    getNamecheapConfiguration("appointment");
    const db = database();
    await db.prepare(
      "CREATE TABLE IF NOT EXISTS incomplete_appointment_notices (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL)"
    ).run();
    const now = Date.now();
    await db.prepare("DELETE FROM incomplete_appointment_notices WHERE created_at < ?")
      .bind(now - 2 * 86_400_000).run();
    const claim = await db.prepare(
      "INSERT OR IGNORE INTO incomplete_appointment_notices (id, created_at) VALUES (?, ?)"
    ).bind(id, now).run();
    if (!claim.meta.changes) return new Response(null, { status: 204 });

    const lines = [
      "The visitor viewed appointment options and did not submit a booking before leaving, refreshing, or becoming inactive.",
      `Name: ${name}`,
      `Age: ${age}`,
      ...(reference ? [`Case ID: ${reference}`] : []),
      `Contact method: ${method}`,
      `Contact details: ${details}`,
    ];
    const text = lines.join("\n");
    const safe = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    try {
      await sendNamecheapEmail({ subject, text, html: `<p>${safe.replaceAll("\n", "<br>")}</p>` }, "appointment");
    } catch {
      await db.prepare("DELETE FROM incomplete_appointment_notices WHERE id = ?").bind(id).run();
      return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
