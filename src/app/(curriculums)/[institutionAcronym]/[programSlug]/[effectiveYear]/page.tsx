import ProgramPage from "@/components/curriculum/program-page";
import { getCurriculumParams } from "@/server/catalog";

export async function generateStaticParams() {
  return getCurriculumParams();
}

export default async function CurriculumVersionPage({
  params,
}: {
  params: Promise<{
    institutionAcronym: string;
    programSlug: string;
    effectiveYear: string;
  }>;
}) {
  return <ProgramPage {...(await params)} />;
}
