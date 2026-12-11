import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/account/avatar";
import { getRevisions } from "@/server/history";

export const metadata: Metadata = { title: "Historial · Mi Malla" };

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium" });

export default async function HistoryPage({
  params,
}: {
  params: Promise<{ curriculumId: string }>;
}) {
  const { curriculumId } = await params;
  const revisions = await getRevisions(curriculumId);

  return (
    <ol className="flex flex-col divide-y rounded-lg border">
      {revisions.map((revision, index) => (
        <li key={revision.id} className="flex items-center gap-3 px-3 py-2.5">
          <Avatar
            image={revision.author.image}
            username={revision.author.username}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{revision.message}</p>
            <p className="text-muted-foreground truncate text-xs">
              @{revision.author.username} ·{" "}
              {dateFormat.format(revision.createdAt)}
              {index === 0 && " · Revisión actual"}
            </p>
          </div>
          {revision.proposalId && (
            <Link
              href={`/proposals/${revision.proposalId}`}
              className="text-muted-foreground hover:text-foreground shrink-0 text-xs underline underline-offset-4"
            >
              Ver propuesta
            </Link>
          )}
        </li>
      ))}
    </ol>
  );
}
