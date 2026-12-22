"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useI18n } from "../I18n";
import { Search } from "../icons";

export default function SagaSearch({ initial }: { initial: string }) {
  const { d, href } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [, start] = useTransition();
  const last = useRef(initial);
  useEffect(() => {
    const s = q.trim();
    if (s === last.current || s.length === 1) return;
    const t = setTimeout(() => { last.current = s; start(() => router.replace(href(`/sagas${s ? `?q=${encodeURIComponent(s)}` : ""}`), { scroll: false })); }, 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return <label className="wl-search"><Search size={17} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={d.saga.search} aria-label={d.saga.search} /></label>;
}
