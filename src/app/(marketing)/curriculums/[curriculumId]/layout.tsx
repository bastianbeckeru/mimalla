import Link from "next/link";
import { notFound } from "next/navigation";
import CurriculumTabs from "@/components/proposals/curriculum-tabs";
import { getCurriculumSummary } from "@/server/history";

const listFormat = new Intl.ListFormat("es", { type: "conjunction" });

export default async function CurriculumLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ curriculumId: string }>;
}) {
  const { curriculumId } = await params;
  const summary = await getCurriculumSummary(curriculumId);
  if (!summary) notFound();
  const base = `/curriculums/${curriculumId}`;

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 px-4 pb-8 sm:px-6">
      <header className="flex flex-col gap-1">
        <p className="text-muted-foreground text-sm">
          {summary.institutionName}
        </p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          <Link href={`/${summary.path}`} className="hover:underline">
            {summary.programName} {summary.effectiveYear}
          </Link>
        </h1>
        {summary.maintainers.length > 0 && (
          <p className="text-muted-foreground text-sm">
            Mantenida por{" "}
            <Link
              href={`${base}/maintainers`}
              className="hover:text-foreground underline-offset-4 hover:underline"
            >
              {listFormat.format(
                summary.maintainers.map(({ username }) => `@${username}`),
              )}
            </Link>
          </p>
        )}
      </header>
      <CurriculumTabs
        tabs={[
          { href: `${base}/proposals`, label: "Propuestas" },
          { href: `${base}/history`, label: "Historial" },
          { href: `${base}/maintainers`, label: "Mantenedores" },
        ]}
      />
      {children}
    </main>
  );
}
