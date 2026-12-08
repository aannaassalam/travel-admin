import {
  CONTRACT_KINDS,
  listContractTemplates,
  saveContractTemplate,
  type ContractKind
} from "@/api/functions/equipment.api";
import AdminLayout from "@/components/Layout/AdminLayout";
import QueryError from "@/components/QueryError";
import { message } from "@/components/Transfers/transfers.lib";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useLeaveGuard } from "@/hooks/useUnsaved";
import { formatDateTime } from "@/lib/functions/format.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * The three contract texts (equipment rental, equipment sale, car rental), in
 * French and English, with their {{placeholders}}. A contract is written from
 * them when its booking is paid, then frozen: saving here changes the next
 * ones, never a contract already made.
 */

type Draft = { fr: string; en: string };
const LANGS = ["fr", "en"] as const;

export default function ContractTemplatesPage() {
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("settings:write");
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["contract-templates"],
    queryFn: listContractTemplates,
    refetchOnMount: "always"
  });
  const [drafts, setDrafts] = useState<Partial<Record<ContractKind, Draft>>>({});
  const [dirty, setDirtyState] = useState<ContractKind[]>([]);
  // Read by the effect below without re-running it: a save's refetch, not the save, refills a text.
  const typing = useRef<ContractKind[]>([]);
  const setDirty = (next: (d: ContractKind[]) => ContractKind[]) => {
    typing.current = next(typing.current);
    setDirtyState(typing.current);
  };
  useLeaveGuard({ dirty: dirty.length > 0 });

  // The saved texts, except where someone is typing.
  useEffect(() => {
    if (!data) return;
    setDrafts((d) => {
      const next = { ...d };
      for (const tpl of data.templates) {
        if (!typing.current.includes(tpl.kind)) next[tpl.kind] = { fr: tpl.body?.fr ?? "", en: tpl.body?.en ?? "" };
      }
      return next;
    });
  }, [data]);

  const { mutate: save, isPending, variables } = useMutation({
    mutationFn: (kind: ContractKind) => saveContractTemplate(kind, drafts[kind] ?? { fr: "", en: "" }),
    meta: { showToast: false },
    onSuccess: (_r, kind) => {
      setDirty((d) => d.filter((k) => k !== kind));
      toast.success(t("eq.tpl.saved"));
    },
    onError: (e) => toast.error(message(e, t("inv.restaurant.saveFailed")))
  });

  const edit = (kind: ContractKind, lang: (typeof LANGS)[number], text: string) => {
    setDrafts((d) => ({ ...d, [kind]: { ...(d[kind] ?? { fr: "", en: "" }), [lang]: text } }));
    setDirty((d) => (d.includes(kind) ? d : [...d, kind]));
  };

  return (
    <AdminLayout title={t("nav.settings.contracts")} description={t("eq.tpl.description")}>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : isError ? (
        <QueryError error={error} onRetry={() => refetch()} />
      ) : (
        <div className="flex max-w-4xl flex-col gap-6">
          <Card className="gap-0 p-5">
            <h2 className="mb-1 text-sm font-medium">{t("eq.tpl.placeholders")}</h2>
            <p className="mb-3 text-xs text-muted-foreground">{t("eq.tpl.placeholdersHint")}</p>
            <ul className="flex flex-wrap gap-1.5" dir="ltr">
              {data?.placeholders.map((p) => (
                <li key={p}>
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{`{{${p}}}`}</code>
                </li>
              ))}
            </ul>
          </Card>

          {CONTRACT_KINDS.map((kind) => {
            const saved = data?.templates.find((x) => x.kind === kind);
            const draft = drafts[kind] ?? { fr: "", en: "" };
            const isDirty = dirty.includes(kind);
            return (
              <Card key={kind} className="gap-0 p-5">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-medium">{t(`eq.contract.kind.${kind}` as TranslationKey)}</h2>
                    <p className="text-xs text-muted-foreground">
                      {saved && !saved.isDefault
                        ? t("eq.tpl.version", { n: saved.version, date: formatDateTime(saved.updatedAt) })
                        : t("eq.tpl.default")}
                    </p>
                  </div>
                  {canWrite ? (
                    <div className="flex items-center gap-2">
                      {isDirty ? (
                        <span className="text-xs text-amber-600 dark:text-amber-400">
                          {t("inv.restaurant.unsaved")}
                        </span>
                      ) : null}
                      <Button
                        size="sm"
                        disabled={!isDirty || !draft.fr.trim() || (isPending && variables === kind)}
                        onClick={() => save(kind)}
                      >
                        {isPending && variables === kind ? t("inv.restaurant.saving") : t("common.save")}
                      </Button>
                    </div>
                  ) : null}
                </div>
                <Tabs defaultValue="fr">
                  <TabsList>
                    {LANGS.map((l) => (
                      <TabsTrigger key={l} value={l}>
                        {l === "fr" ? "Français" : "English"}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {LANGS.map((l) => (
                    <TabsContent key={l} value={l} className="mt-2">
                      <Textarea
                        dir="ltr"
                        lang={l}
                        rows={18}
                        disabled={!canWrite}
                        aria-label={`${t(`eq.contract.kind.${kind}` as TranslationKey)} · ${l.toUpperCase()}`}
                        className="font-mono text-xs leading-relaxed"
                        value={draft[l]}
                        onChange={(e) => edit(kind, l, e.target.value)}
                      />
                    </TabsContent>
                  ))}
                </Tabs>
                <p className="mt-2 text-[11px] text-muted-foreground">{t("eq.tpl.languageHint")}</p>
              </Card>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
