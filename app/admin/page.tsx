"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/components/store";
import { Broadcasts, Clients, MenuAdmin, Orders, Promos, Requests, SettingsForm } from "@/components/admin";
import { Empty } from "@/components/ui";
const TABS = { orders: Orders, requests: Requests, menu: MenuAdmin, promos: Promos, broadcasts: Broadcasts, clients: Clients, settings: SettingsForm };
type Tab = keyof typeof TABS;
export default function Admin() {
  const { t, me } = useStore(), [tab, setTab] = useState<Tab>("orders");
  useEffect(() => { const q = new URLSearchParams(location.search).get("tab"); if (q && q in TABS) setTab(q as Tab); }, []);
  if (!me?.is_admin) return <Empty head={t("error.forbidden")} />;
  const View = TABS[tab];
  return <div className="stack"><h1>{t("adm.title")}</h1><div className="chips">{(Object.keys(TABS) as Tab[]).map((k) => <button key={k} aria-current={k === tab} onClick={() => setTab(k)}>{t(`adm.${k}`)}</button>)}</div><View /></div>;
}
