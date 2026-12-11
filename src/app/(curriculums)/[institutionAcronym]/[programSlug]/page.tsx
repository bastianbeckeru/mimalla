import ProgramPage from "@/components/curriculum/program-page";
import { getProgramParams } from "@/server/catalog";

export async function generateStaticParams() {
  return getProgramParams();
}

export default async function CurrentCurriculumPage({
  params,
}: {
  params: Promise<{ institutionAcronym: string; programSlug: string }>;
}) {
  return <ProgramPage {...(await params)} />;
}
