import { Suspense } from "react";
import { WorldMap } from "@/components/map/WorldMap";
import { ApiDown } from "@/components/shell/ApiDown";
import { loadModules } from "@/lib/data";

async function MapData() {
  const modules = await loadModules();
  if (!modules.length) return <ApiDown />;
  return <WorldMap modules={modules} />;
}

function MapSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_560px]">
        <div className="h-24 max-w-xl animate-pulse rounded-sm bg-muted" />
        <div className="grid grid-cols-4 gap-2">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-sm bg-muted" />)}</div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="aspect-[16/9] animate-pulse rounded-sm bg-muted" />
        <div className="animate-pulse rounded-sm bg-muted" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-56 animate-pulse rounded-sm bg-muted" />)}
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<MapSkeleton />}>
      <MapData />
    </Suspense>
  );
}
