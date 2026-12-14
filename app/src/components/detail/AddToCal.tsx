"use client";
import { Calendar } from "../icons";
import { useI18n } from "../I18n";

/**
 * Pridá epizódu do kalendára (celodenná udalosť v deň vydania).
 * Android: .ics súbor by sa len potichu stiahol, preto otvoríme Google Kalendár s predvyplnenou udalosťou.
 * Inde stiahne .ics (iPhone a počítač ho otvoria v kalendári).
 */
export default function AddToCal({ title, date, url }: { title: string; date: string; url: string }) {
  const { d } = useI18n();
  function dl() {
    const day = date.replace(/-/g, "");
    const next = new Date(date + "T12:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
    const esc = (s: string) => s.replace(/[\;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//seeno//sk", "BEGIN:VEVENT",
      `UID:${day}-${Math.abs([...url].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7))}@kukatko`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, "")}`,
      `SUMMARY:${esc(title)}`, `URL:${url}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    if (/Android/i.test(navigator.userAgent)) {
      const q = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${day}/${next.toISOString().slice(0, 10).replace(/-/g, "")}`, details: url });
      window.open(`https://calendar.google.com/calendar/render?${q}`, "_blank", "noopener");
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "epizoda.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return <button className="btn soft" onClick={dl}><Calendar />{d.dt.addCal}</button>;
}
