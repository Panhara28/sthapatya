import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LESSONS } from "@atlas/content";
import { LessonPlayer } from "@/components/player/LessonPlayer";
import { ProtocolExplorer, type ProtocolSummary } from "@/components/protocols/ProtocolExplorer";
import { loadLesson } from "@/lib/data";

/** The explorer's protocol list: every protocol lesson in the module, in course order. */
function protocolsOf(moduleId: string): ProtocolSummary[] {
  return LESSONS.filter((l) => l.module === moduleId && l.protocol).map((l) => ({
    id: l.id, name: l.protocol!.name, fullName: l.protocol!.fullName, category: l.protocol!.category,
  }));
}

async function LessonData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadLesson(id);
  if (!data) notFound();
  return (
    <>
      <title>{`${data.lesson.title} · Sthāpatya`}</title>
      {data.lesson.protocol ? (
        <ProtocolExplorer key={data.lesson.id} data={data} protocols={protocolsOf(data.lesson.module)} />
      ) : (
        <LessonPlayer key={data.lesson.id} data={data} />
      )}
    </>
  );
}

function PlayerSkeleton() {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-4">
        <div className="h-4 w-48 animate-pulse rounded-sm bg-muted" />
        <div className="h-8 w-80 max-w-full animate-pulse rounded-sm bg-muted" />
        <div className="aspect-[16/9] animate-pulse rounded-sm bg-muted" />
        <div className="h-24 animate-pulse rounded-sm bg-muted" />
      </div>
      <div className="hidden space-y-4 xl:block">
        <div className="h-80 animate-pulse rounded-sm bg-muted" />
        <div className="h-72 animate-pulse rounded-sm bg-muted" />
      </div>
    </div>
  );
}

export default function LessonPage({ params }: PageProps<"/[lang]/lesson/[id]">) {
  return (
    <Suspense fallback={<PlayerSkeleton />}>
      <LessonData params={params} />
    </Suspense>
  );
}
