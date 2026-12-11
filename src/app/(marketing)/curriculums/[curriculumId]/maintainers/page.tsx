import type { Metadata } from "next";
import { headers } from "next/headers";
import Avatar from "@/components/account/avatar";
import AddMaintainerForm from "@/components/maintainers/add-maintainer-form";
import LeaveButton from "@/components/maintainers/leave-button";
import ReplaceDialog from "@/components/maintainers/replace-dialog";
import { Badge } from "@/components/ui/badge";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { isEntityId } from "@/server/db/columns";
import {
  listInvitable,
  listMaintainers,
} from "@/server/db/queries/maintainers";
import { getCurriculumSummary } from "@/server/history";
import {
  canAddMaintainer,
  INACTIVE_DAYS,
  INVITATION_PROPOSALS,
} from "@/server/maintainer-rules";

export const metadata: Metadata = { title: "Mantenedores · Mi Malla" };

const DISCORD_URL = "https://discord.gg/wez3cJDzXk";

const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium" });

export default async function MaintainersPage({
  params,
}: {
  params: Promise<{ curriculumId: string }>;
}) {
  const { curriculumId } = await params;
  if (!isEntityId("curriculum", curriculumId)) return null;
  const [session, summary, maintainers] = await Promise.all([
    headers().then((requestHeaders) =>
      auth.api.getSession({ headers: requestHeaders }),
    ),
    getCurriculumSummary(curriculumId),
    listMaintainers(db, curriculumId, new Date()),
  ]);
  if (!summary) return null;

  const viewer = session && {
    id: session.user.id,
    isAdmin: Boolean(session.user.isAdmin),
    isMaintainer: maintainers.some(({ user }) => user.id === session.user.id),
  };
  const canChange = viewer !== null && !summary.isArchived;
  const canAdd = canChange && canAddMaintainer(viewer);
  const invitable = canAdd ? await listInvitable(db, curriculumId) : [];
  const someoneReplaceable = maintainers.some(
    ({ isReplaceable }) => isReplaceable,
  );

  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted-foreground max-w-prose text-sm">
        Quienes mantienen esta malla aprueban o cierran sus propuestas y la
        cambian directamente. Si alguien lleva {INACTIVE_DAYS} días sin
        actividad mientras hay propuestas esperando, un admin puede reemplazarlo
        a pedido de quien tenga propuestas aprobadas en la malla.
      </p>
      <ul className="flex flex-col divide-y rounded-lg border">
        {maintainers.map(({ user, since, lastActiveAt, isReplaceable }) => (
          <li key={user.id} className="flex items-center gap-3 px-3 py-2.5">
            <Avatar image={user.image} username={user.username} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium">
                <span className="truncate">@{user.username}</span>
                {isReplaceable && <Badge variant="outline">Inactivo</Badge>}
              </p>
              <p className="text-muted-foreground truncate text-xs">
                Desde el {dateFormat.format(since)} · Última actividad el{" "}
                {dateFormat.format(lastActiveAt)}
              </p>
            </div>
            {canChange && user.id === viewer.id && maintainers.length > 1 && (
              <LeaveButton curriculumId={curriculumId} />
            )}
            {canChange && viewer.isAdmin && isReplaceable && (
              <ReplaceDialog curriculumId={curriculumId} maintainer={user} />
            )}
          </li>
        ))}
      </ul>
      {someoneReplaceable && !viewer?.isAdmin && (
        <p className="text-muted-foreground max-w-prose text-sm">
          Si tienes propuestas aprobadas en esta malla, puedes pedir en{" "}
          <a
            href={DISCORD_URL}
            className="hover:text-foreground underline underline-offset-4"
          >
            nuestro Discord
          </a>{" "}
          que un admin te asigne en lugar de quien está inactivo.
        </p>
      )}
      {canAdd && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Agregar mantenedores</h2>
          <p className="text-muted-foreground max-w-prose text-sm">
            Quien agregues podrá aprobar propuestas y cambiar la malla desde
            ahora. Te sugerimos a quienes tienen {INVITATION_PROPOSALS} o más
            propuestas aprobadas en ella.
          </p>
          <AddMaintainerForm
            curriculumId={curriculumId}
            invitable={invitable}
          />
        </section>
      )}
    </div>
  );
}
