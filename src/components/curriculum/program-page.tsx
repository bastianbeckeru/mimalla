import { notFound } from "next/navigation";
import CurriculumView from "@/components/curriculum/curriculum-view";
import ProgramHeader from "@/components/curriculum/program-header";
import { getCurriculum, getCurriculumId, getProgram } from "@/server/catalog";
import { getCurrentYear } from "@/utils/curriculum";

export default async function ProgramPage({
  institutionAcronym,
  programSlug,
  effectiveYear,
}: {
  institutionAcronym: string;
  programSlug: string;
  effectiveYear?: string;
}) {
  const program = await getProgram({ institutionAcronym, programSlug });
  if (!program) notFound();
  const params = {
    institutionAcronym,
    programSlug,
    effectiveYear:
      effectiveYear ?? String(getCurrentYear(program.effectiveYears)),
  };
  const [curriculum, curriculumId] = await Promise.all([
    getCurriculum(params),
    getCurriculumId(params),
  ]);
  if (!curriculum || !curriculumId) notFound();

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden border-t lg:rounded-md lg:border">
      <ProgramHeader
        program={program}
        curriculum={curriculum}
        curriculumId={curriculumId}
      />
      <CurriculumView curriculum={curriculum} />
    </div>
  );
}
