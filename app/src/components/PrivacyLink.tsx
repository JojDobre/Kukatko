"use client";
/** Znovu otvorí okno súhlasu s cookies od Google (Privacy & messaging v AdSense). */
export default function PrivacyLink({ label, className = "link", icon }: { label: string; className?: string; icon?: React.ReactNode }) {
  return (
    <button className={className} onClick={() => {
      const w = window as any;
      w.googlefc = w.googlefc || {};
      w.googlefc.callbackQueue = w.googlefc.callbackQueue || [];
      w.googlefc.callbackQueue.push(() => w.googlefc.showRevocationMessage?.());
    }}>{icon}{label}</button>
  );
}
