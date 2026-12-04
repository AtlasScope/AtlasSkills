import type { Metadata } from "next";
import { GuidePage, guideTitle } from "@/components/guide/GuidePage";
import { LESSONS } from "@/lib/start";

export const dynamicParams = false;
export const generateStaticParams = () => LESSONS.map((l) => ({ lesson: l.slug }));

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  const t = guideTitle("learn", (await params).lesson);
  return t ? { title: `${t.s.title}: lesson ${t.n}`, description: t.s.goal, alternates: { canonical: `/learn/${t.s.slug}` } } : {};
}

export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  return <GuidePage guide="learn" slug={(await params).lesson} />;
}
