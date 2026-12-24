import { useState } from "react";
import { useI18n } from "@/components/I18n";
import { toast } from "@/components/toast";
import { openPrivacyOptions } from "./ads";

/** Nastavenia súkromia v appke: formulár súhlasu s reklamami z AdMob (na webe je to súhlas AdSense). */
export default function PrivacyLink({ label, className = "link", icon }: { label: string; className?: string; icon?: React.ReactNode }) {
  const { d } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <button className={className} disabled={busy} aria-busy={busy} onClick={async () => {
      setBusy(true);
      const ok = await openPrivacyOptions();
      setBusy(false);
      if (!ok) toast(d.about.privacyNone);
    }}>{icon}{label}</button>
  );
}
