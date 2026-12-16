import { Suspense } from "react";
import type { Metadata } from "next";
import { getT } from "@/lib/locale";
import { CompareView } from "@/components/player/CompareView";
import { ApiDown } from "@/components/shell/ApiDown";
import { loadModules } from "@/lib/data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).compare.title };
}

async function CompareData() {
  const modules = await loadModules();
  if (!modules.length) return <ApiDown />;
  return <CompareView modules={modules} />;
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="aspect-[16/9] animate-pulse rounded-sm bg-muted" />}>
      <CompareData />
    </Suspense>
  );
}
