import { assetUrl } from "@/api/endpoints";
import {
  issueAction,
  RESOLUTION_KINDS,
  type EquipmentIssue,
  type IssueAction,
  type IssuePhoto,
  type ResolutionKind
} from "@/api/functions/equipment.api";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { message } from "@/components/Transfers/transfers.lib";
import { IssueStatusBadge, nameOf } from "@/components/equipment/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/functions/format.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

/** A customer's report: what they wrote, their photos, and the office's moves on it. */

export const orderOf = (i: EquipmentIssue) =>
  typeof i.order === "object" && i.order ? i.order : { id: String(i.order ?? ""), reference: undefined };
export const customerOf = (i: EquipmentIssue) =>
  typeof i.customer === "object" && i.customer ? i.customer : undefined;

type Panel = "replace" | "resolve" | "reject" | null;

export default function IssueDialog({ issue, onClose }: { issue: EquipmentIssue; onClose: () => void }) {
  const { t } = useT();
  const { can } = useCan();
  const open = issue.status === "OPEN" || issue.status === "IN_PROGRESS";
  const canAct = can("orders:write") && open;
  const [panel, setPanel] = useState<Panel>(null);
  const [count, setCount] = useState("1");
  const [kind, setKind] = useState<ResolutionKind>("REPAIRED");
  const [note, setNote] = useState("");
  const order = orderOf(issue);
  const customer = customerOf(issue);

  // The dialog's issue is a copy: it closes once the move is made, and the list reloads (MutationCache).
  const { mutate, isPending } = useMutation({
    mutationFn: (a: IssueAction) => issueAction(issue.id, a),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("ops.order.updated"));
      onClose();
    },
    onError: (e) => toast.error(message(e, t("ops.order.actionFailed")))
  });

  const n = Math.floor(Number(count));
  const send = () =>
    panel === "replace"
      ? mutate({ action: "replace", count: n, note: note.trim() })
      : panel === "resolve"
        ? mutate({ action: "resolve", kind, note: note.trim() })
        : mutate({ action: "reject", note: note.trim() });
  const ready =
    panel === "replace" ? n >= 1 : panel === "reject" ? note.trim().length > 0 : panel === "resolve";

  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {nameOf(issue.equipment) || t("eq.issue.title")}
            <IssueStatusBadge status={issue.status} />
          </DialogTitle>
          <DialogDescription>
            {[
              formatDateTime(issue.createdAt),
              customer?.name,
              customer?.phone
            ]
              .filter(Boolean)
              .join(" · ")}
            {order.id ? (
              <>
                {" · "}
                <Link href={`/bookings/${order.id}`} className="underline underline-offset-2">
                  {order.reference ?? t("eq.moves.booking")}
                </Link>
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {issue.replacementRequested ? (
            <Badge variant="secondary" className="w-fit bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              {t("eq.issue.replacementRequested")}
            </Badge>
          ) : null}
          <p className="whitespace-pre-wrap rounded-md bg-muted/60 p-3 text-sm">{issue.description}</p>

          {issue.photos?.length ? (
            <div>
              <h3 className="mb-2 text-sm font-medium">{t("eq.issue.photos")}</h3>
              <div className="flex flex-wrap gap-2">
                {issue.photos.map((p, i) => (
                  <Photo key={`${i}-${p.fileName}`} photo={p} />
                ))}
              </div>
            </div>
          ) : null}

          {issue.resolution ? (
            <p className="text-sm">
              <span className="font-medium">{t(`eq.issue.kind.${issue.resolution.kind}` as TranslationKey)}</span>
              {issue.resolution.note ? ` — ${issue.resolution.note}` : ""}
              {issue.resolution.at ? (
                <span className="text-xs text-muted-foreground"> · {formatDateTime(issue.resolution.at)}</span>
              ) : null}
            </p>
          ) : null}

          {issue.timeline?.length ? (
            <div>
              <h3 className="mb-1 text-sm font-medium">{t("ops.order.history")}</h3>
              <ol className="flex flex-col gap-1 text-xs">
                {issue.timeline.map((e, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-36 shrink-0 text-muted-foreground">{formatDateTime(e.at)}</span>
                    <span>
                      {[e.event, e.note, typeof e.actor === "string" ? e.actor : (e.actor?.name ?? e.actor?.email)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          {canAct ? (
            <div className="flex flex-col gap-3 border-t pt-4">
              <div className="flex flex-wrap gap-2">
                {issue.status === "OPEN" ? (
                  <Button size="sm" disabled={isPending} onClick={() => mutate({ action: "start" })}>
                    {t("eq.issue.start")}
                  </Button>
                ) : null}
                {(["replace", "resolve", "reject"] as const).map((p) => (
                  <Button
                    key={p}
                    size="sm"
                    variant={panel === p ? "secondary" : "outline"}
                    aria-pressed={panel === p}
                    onClick={() => setPanel(panel === p ? null : p)}
                  >
                    {t(`eq.issue.${p}` as TranslationKey)}
                  </Button>
                ))}
              </div>
              {panel ? (
                <div className="flex flex-col gap-3 rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">{t(`eq.issue.${panel}Hint` as TranslationKey)}</p>
                  {panel === "replace" ? (
                    <div>
                      <Label htmlFor="issue-count" className="text-xs">
                        {t("eq.stock.count")}
                      </Label>
                      <Input
                        id="issue-count"
                        type="number"
                        min={1}
                        step={1}
                        className="max-w-32"
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                      />
                    </div>
                  ) : null}
                  {panel === "resolve" ? (
                    <div className="max-w-xs">
                      <Label className="text-xs">{t("eq.issue.kind")}</Label>
                      <OptionSelect
                        aria-label={t("eq.issue.kind")}
                        value={kind}
                        onChange={(v) => setKind(v as ResolutionKind)}
                        options={RESOLUTION_KINDS.map((k) => ({
                          value: k,
                          label: t(`eq.issue.kind.${k}` as TranslationKey)
                        }))}
                      />
                    </div>
                  ) : null}
                  <div>
                    <Label htmlFor="issue-note" className="text-xs">
                      {t("eq.note")}
                      {panel === "reject" ? " *" : ""}
                    </Label>
                    <Textarea id="issue-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="ghost" disabled={isPending} onClick={onClose}>
            {t("common.close")}
          </Button>
          {canAct && panel ? (
            <Button
              variant={panel === "reject" ? "destructive" : "default"}
              disabled={!ready || isPending}
              onClick={send}
            >
              {t(`eq.issue.${panel}` as TranslationKey)}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A private photo, through the short-lived link the server signed with the list. */
function Photo({ photo }: { photo: IssuePhoto }) {
  const { t } = useT();
  return photo.url ? (
    <a href={assetUrl(photo.url)} target="_blank" rel="noreferrer noopener" title={photo.fileName}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={assetUrl(photo.url)} alt={photo.fileName} className="size-24 rounded-md border object-cover" />
    </a>
  ) : (
    <span className="flex size-24 items-center justify-center rounded-md border p-1 text-center text-[11px] text-muted-foreground">
      {t("eq.issue.photoFailed")}
    </span>
  );
}
