import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import ProfileView from "@/screens/profile";
import { loadProfile } from "@/screens/profile.load";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.profile.metaTitle, robots: { index: false } };
}

export default async function Profile({ params, searchParams }: { params: LangParams; searchParams: Promise<{ code?: string; login?: string; del?: string }> }) {
  const pc = await page(params);
  return <ProfileView {...pc} data={await loadProfile(pc, {}, await searchParams)} />;
}
