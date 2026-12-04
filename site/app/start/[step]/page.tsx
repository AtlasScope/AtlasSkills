import type { Metadata } from "next";
import { GuidePage, guideTitle } from "@/components/guide/GuidePage";
import { STEPS } from "@/lib/start";

export const dynamicParams = false;
export const generateStaticParams = () => STEPS.map((s) => ({ step: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ step: string }> }): Promise<Metadata> {
  const t = guideTitle("start", (await params).step);
  return t ? { title: `${t.s.title}: first app, step ${t.n}`, description: t.s.goal, alternates: { canonical: `/start/${t.s.slug}` } } : {};
}

export default async function StartStep({ params }: { params: Promise<{ step: string }> }) {
  return <GuidePage guide="start" slug={(await params).step} />;
}
