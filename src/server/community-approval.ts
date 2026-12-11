import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { CATALOG_TAG } from "@/server/catalog";
import { db } from "@/server/db/client";
import {
  settleDueProposals,
  settleProposal,
} from "@/server/db/queries/reviews";

type Settling = Parameters<typeof settleDueProposals>[1];

function refreshCatalogIf(settled: boolean) {
  if (settled) after(() => revalidateTag(CATALOG_TAG, "max"));
}

export async function settleOpenedProposal(proposalId: string) {
  refreshCatalogIf(await settleProposal(db, proposalId, new Date()));
}

export async function settleListedProposals(settling: Settling) {
  refreshCatalogIf((await settleDueProposals(db, settling, new Date())) > 0);
}
