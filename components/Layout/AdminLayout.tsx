import { logout as logoutApi } from "@/api/functions/auth.api";
import GlobalSearch, {
  SEARCH_PERMISSIONS
} from "@/components/Search/GlobalSearch";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { BRAND } from "@/lib/brand";
import { useDisplayCurrency } from "@/lib/displayCurrency";
import { clearAuthToken } from "@/lib/functions/auth.lib";
import { BASE_CURRENCY, formatFC } from "@/lib/functions/format.lib";
import { LOCALE_LABELS, LOCALES, type Locale } from "@/lib/i18n/dictionaries";
import { useT } from "@/lib/i18n/useT";
import { canOpenRoute, useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Briefcase,
  Building2,
  CalendarRange,
  CarFront,
  CarTaxiFront,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquare,
  Search,
  Settings,
  ShoppingBag,
  Stamp,
  Ticket,
  UserCog,
  Users,
  Handshake,
  Wrench
} from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import type { TranslationKey } from "@/lib/i18n/messages";

/**
 * Information architecture from guide §3, including its sub-levels.
 *
 * §3: "fixed sidebar, never collapsing more than one level" — so children are
 * exactly one deep and expand in place rather than nesting further.
 *
 * An item's permission is the one its href needs in ROUTE_PERMISSIONS, so the
 * sidebar and the route guard cannot disagree about who may open a page.
 * RouteGuard also uses this order to pick a landing page.
 */
interface NavItem {
  href: string;
  key: TranslationKey;
  icon: typeof Ticket;
  children?: { href: string; key: TranslationKey }[];
}

export const NAV: NavItem[] = [
  { href: "/", key: "nav.dashboard", icon: LayoutDashboard },
  // One link: the queues are the page's own tabs (2026-11-09: no repeats).
  { href: "/bookings", key: "nav.bookings", icon: Ticket },
  { href: "/enquiries", key: "nav.enquiries", icon: MessageSquare },
  // Where the business operates — everything the public search box offers.
  { href: "/locations", key: "nav.locations", icon: MapPin },
  { href: "/suppliers", key: "nav.suppliers", icon: Handshake },
  {
    href: "/inventory",
    key: "nav.inventory",
    icon: CalendarRange,
    children: [
      { href: "/inventory?group=HOTEL", key: "nav.inventory.HOTEL" },
      { href: "/inventory?group=RESTAURANT", key: "nav.inventory.RESTAURANT" },
      { href: "/inventory?group=FLIGHT", key: "nav.inventory.FLIGHT" },
      { href: "/inventory?group=BUS", key: "nav.inventory.BUS" },
      { href: "/inventory?group=CAR", key: "nav.inventory.CAR" },
      { href: "/inventory?group=PROPERTY", key: "nav.inventory.PROPERTY" },
      { href: "/inventory?group=ACTIVITY", key: "nav.inventory.ACTIVITY" }
    ]
  },
  // Vehicles for sale: one level deep only (§3), so its own group under Inventory.
  {
    href: "/vehicle-sales",
    key: "nav.vehicleSales",
    icon: CarFront,
    children: [
      { href: "/vehicle-sales", key: "nav.vehicleSales.vehicles" },
      { href: "/vehicle-sales/parkings", key: "nav.vehicleSales.parkings" },
      { href: "/vehicle-sales/catalogue", key: "nav.vehicleSales.catalogue" }
    ]
  },
  // Duty Free: shops and their products; the categories customers browse and
  // the delivery points share one page, a tab each, so one entry.
  {
    href: "/duty-free",
    key: "nav.dutyFree",
    icon: ShoppingBag,
    children: [
      { href: "/duty-free/shops", key: "nav.dutyFree.shops" },
      { href: "/duty-free/catalogue", key: "nav.dutyFree.catalogue" }
    ]
  },
  // Equipment (round 13): rented, or sold and installed. The equipment and its
  // categories are inventory; the customers' reports and the usage report are
  // bookings work (orders:read).
  {
    href: "/equipment",
    key: "nav.equipment",
    icon: Wrench,
    children: [
      { href: "/equipment", key: "nav.equipment.items" },
      { href: "/equipment/categories", key: "nav.equipment.categories" },
      { href: "/equipment/issues", key: "nav.equipment.issues" },
      { href: "/equipment/invoices", key: "nav.equipment.invoices" },
      { href: "/equipment/report", key: "nav.equipment.report" }
    ]
  },
  // E-Visa: the applications (bookings work; their queues are the page's
  // tabs), then its configuration. "/e-visa" itself is no page: the group
  // opens on the first child allowed.
  {
    href: "/e-visa",
    key: "nav.evisa",
    icon: Stamp,
    children: [
      { href: "/e-visa/applications", key: "visa.list.title" },
      { href: "/e-visa/countries", key: "nav.evisa.countries" },
      { href: "/e-visa/types", key: "nav.evisa.types" }
    ]
  },
  // Recruitment (JOBS.md): postings, candidates, recruiters, statistics and
  // the lists. "/recruitment" itself is no page, as for E-Visa.
  {
    href: "/recruitment",
    key: "nav.jobs",
    icon: Briefcase,
    children: [
      { href: "/recruitment/postings", key: "nav.jobs.postings" },
      { href: "/recruitment/companies", key: "nav.jobs.companies" },
      { href: "/recruitment/candidates", key: "nav.jobs.candidates" },
      { href: "/recruitment/recruiters", key: "nav.jobs.recruiters" },
      { href: "/recruitment/stats", key: "nav.jobs.stats" },
      { href: "/recruitment/catalogue", key: "nav.jobs.catalogue" }
    ]
  },
  // Rides with a driver, and the fleet that drives them. The rides board is
  // bookings work (orders:read); the fleet pages are inventory:read.
  {
    href: "/transfers",
    key: "nav.transfers",
    icon: CarTaxiFront,
    children: [
      { href: "/transfers", key: "nav.transfers.rides" },
      { href: "/transfers/drivers", key: "nav.transfers.drivers" },
      { href: "/transfers/vehicles", key: "nav.transfers.vehicles" },
      { href: "/transfers/categories", key: "nav.transfers.categories" },
      { href: "/transfers/places", key: "nav.transfers.places" },
      // Each city's readiness: what is still missing before rides can run.
      { href: "/transfers/setup", key: "nav.transfers.setup" }
    ]
  },
  { href: "/customers", key: "nav.customers", icon: Users },
  // No Payments entry (2026-11-09): that page is a filtered booking list, and
  // the dashboard covers it. The page stays, reachable by its address.
  // What the website shows: its texts, the partners' logos (homepage and app)
  // and the customers' reviews waiting for approval.
  {
    href: "/content",
    key: "nav.content",
    icon: Building2,
    children: [
      { href: "/content", key: "nav.content.texts" },
      { href: "/partners", key: "nav.partners" },
      { href: "/reviews", key: "nav.reviews" }
    ]
  },
  { href: "/notifications", key: "nav.notifications", icon: Bell },
  {
    href: "/settings",
    key: "nav.settings",
    icon: Settings,
    children: [
      { href: "/settings", key: "nav.settings.general" },
      // The equipment and car rental contracts' texts (round 13).
      { href: "/settings/contracts", key: "nav.settings.contracts" }
    ]
  },
  { href: "/users", key: "nav.users", icon: UserCog },
  { href: "/roles", key: "nav.roles", icon: KeyRound },
  { href: "/audit-log", key: "nav.auditLog", icon: FileText }
];

/**
 * Sign out, shared with the screens that render without this layout.
 *
 * The query cache is emptied once the page is gone: the next person to sign in
 * on this tab may hold fewer permissions, and must not be shown what the last
 * one loaded.
 */
export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate: signOut, isPending } = useMutation({
    mutationFn: logoutApi,
    onSettled: async () => {
      clearAuthToken();
      await router.replace("/login");
      queryClient.clear();
    }
  });
  return { signOut, isPending };
}

export default function AdminLayout({
  children,
  title,
  description
}: {
  children: React.ReactNode;
  title: string;
  description?: string;
}) {
  const router = useRouter();
  const { t, locale, setLocale } = useT();
  const { currency, offered, rates, setCurrency } = useDisplayCurrency();
  const [searchOpen, setSearchOpen] = useState(false);

  const { admin, can } = useCan();
  const { signOut, isPending } = useSignOut();

  // Only what this admin may open is listed. A group's pages can need
  // different permissions (Transfers: the rides are orders, the fleet is
  // inventory), so each child is checked on its own, and a group whose first
  // page is closed to this admin opens on the first of its pages that is not.
  const opens = (href: string) => canOpenRoute(admin?.permissions, href.split("?")[0]);
  const nav = NAV.flatMap((item) => {
    const children = item.children?.filter((c) => opens(c.href));
    const to = opens(item.href) ? item.href : children?.[0]?.href;
    return to ? [{ ...item, to, children }] : [];
  });
  const canSearch = SEARCH_PERMISSIONS.some(can);

  /** §13: Cmd/Ctrl+K global search from anywhere. */
  useEffect(() => {
    if (!canSearch) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canSearch]);

  /** §13: unmissable banner distinguishing staging from production. */
  const env = process.env.NEXT_PUBLIC_ENV_LABEL;

  return (
    <div className="flex min-h-screen bg-muted/30">
      <Head>
        <title>{`${title} · ${BRAND}`}</title>
      </Head>
      {canSearch ? (
        <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
      ) : null}

      {/* First in the row, so it is on the right in Arabic (the page is right to left). */}
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-e bg-background md:flex">
        <div className="flex h-16 items-center gap-2 border-b px-5">
          <div className="flex size-8 items-center justify-center rounded-md bg-foreground text-sm font-semibold text-background">
            {BRAND[0]}
          </div>
          <span className="font-semibold tracking-tight">{BRAND}</span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          {nav.map(({ href, to, key, icon: Icon, children }) => {
            // A group is open on any of its pages: Website content's
            // children live at /content, /partners and /reviews.
            const active =
              href === "/"
                ? router.pathname === "/"
                : [href, ...(children ?? []).map((c) => c.href.split("?")[0])].some((p) =>
                    router.pathname.startsWith(p)
                  );
            // Children reveal themselves for the section you are already in —
            // no manual expand/collapse state to remember.
            const showChildren = active && children?.length;
            return (
              <div key={href}>
                <Link
                  href={to}
                  className={cn(
                    "mb-0.5 flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-foreground font-medium text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {t(key)}
                </Link>
                {showChildren ? (
                  <div className="mb-1 ms-4 border-s ps-3">
                    {children!.map((c) => {
                      // A child named by its query (a queue, a group) matches
                      // on it; one named by its path alone (the rides board)
                      // stays lit whatever tab or filter is in the address.
                      const childActive = c.href.includes("?")
                        ? router.asPath === c.href ||
                          router.asPath.endsWith(c.href.split("?")[1])
                        : router.asPath.split("?")[0] === c.href;
                      return (
                        <Link
                          key={c.href}
                          href={c.href}
                          className={cn(
                            "block rounded px-2 py-1 text-[13px] transition-colors",
                            childActive
                              ? "font-medium text-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {t(c.key)}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="border-t p-3">
          {/* §2.3: French by default; seven languages, each named in itself. */}
          <OptionSelect
            aria-label={t("common.language")}
            size="sm"
            value={locale}
            onChange={(v) => setLocale(v as Locale)}
            className="mb-3 bg-background text-xs"
            options={LOCALES.map((l) => ({
              value: l,
              label: <span lang={l}>{LOCALE_LABELS[l]}</span>
            }))}
          />
          <div className="mb-2 px-2">
            <p className="truncate text-sm font-medium">{admin?.name}</p>
            <p className="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground">
              <span>{admin?.roleName}</span>
              <Link
                href="/account"
                className="underline underline-offset-2 hover:text-foreground"
              >
                {t("nav.changePassword")}
              </Link>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {admin?.email}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-muted-foreground"
            disabled={isPending}
            onClick={() => signOut()}
          >
            <LogOut className="size-4 rtl:-scale-x-100" />
            {t("nav.signOut")}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {env ? (
          <div className="bg-amber-400 px-4 py-1 text-center text-xs font-semibold text-amber-950">
            {env}
          </div>
        ) : null}

        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background/95 px-6 backdrop-blur">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight">
              {title}
            </h1>
            {description ? (
              <p className="truncate text-sm text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {canSearch ? (
              <button
                onClick={() => setSearchOpen(true)}
                className="hidden shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted md:flex"
              >
                <Search className="size-3.5" />
                {t("common.search")}
                <kbd className="rounded border bg-muted px-1 text-[10px]">⌘K</kbd>
              </button>
            ) : null}
            {/* The currency franc amounts are read in, on this device only. */}
            {offered.length > 1 ? (
              <div className="flex flex-col items-end">
                {/* The shadcn parts, not OptionSelect: this one keeps its title tooltip. */}
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger
                    size="sm"
                    aria-label={t("currency.label")}
                    title={t("currency.label")}
                    className="bg-background"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {offered.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c === BASE_CURRENCY ? "FC" : c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currency !== BASE_CURRENCY && rates[currency] ? (
                  <span className="mt-0.5 whitespace-nowrap text-[10px] text-muted-foreground">
                    {t("currency.note", {
                      code: currency,
                      rate: formatFC(rates[currency] ?? 0, locale, 2)
                    })}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
