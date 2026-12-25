"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { CakeData, TableData } from "@/lib/types";
import { api, ClientError } from "./client";
import { useRun, useStore } from "./store";
import { Choice, Empty, Field, firstWhen, GuestNote, PhotoButton, Stepper, WhenField } from "./ui";

export function RequestForm({ kind }: { kind: "cake" | "table" }) {
  const { t, me, menu } = useStore(), { busy, run } = useRun(), from = kind === "cake" ? menu!.settings.cakeDays : 0;
  const [who, setWho] = useState({ name: me?.first_name ?? "", phone: me?.phone ?? "" }), [sent, setSent] = useState(false);
  const [cake, setCake] = useState<CakeData>({ cake: "napoleon", kg: 1.5, text: "", photo: "", at: "", comment: "" });
  const [table, setTable] = useState<TableData>({ guests: 2, at: "", comment: "" });
  const [at, setAt] = useState(() => firstWhen(from, kind === "cake" ? "12:00" : "18:00")), key = useRef("");
  if (sent) return <Empty head={t("req.sent")} text={t("req.sentText")}><Link className="btn" href="/profile">{t("req.toProfile")}</Link></Empty>;
  const send = () => run(async () => {
    key.current ||= crypto.randomUUID();
    try { await api("requests", "POST", { key: key.current, kind, ...who, data: { ...(kind === "cake" ? cake : table), at } }); setSent(true); }
    catch (e) { if (!(e instanceof ClientError && e.key === "error.network")) key.current = ""; throw e; }
  });
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="lead"><img src={kind === "cake" ? "/promo-desert.webp" : "/kafe.webp"} alt="" /><div><h1>{t(`${kind}.title`)}</h1><p>{t(`${kind}.lead`)}</p></div></div>
      {!me ? <GuestNote /> : <>
        {kind === "cake" ? <>
          <Choice label={t("cake.kind")} value={cake.cake} onChange={(v) => setCake({ ...cake, cake: v })} options={(["napoleon", "medovik", "zaxer", "other"] as const).map((v) => ({ v, text: t(`cake.${v}`) }))} />
          <Choice label={t("cake.weight")} value={cake.kg} onChange={(kg) => setCake({ ...cake, kg })} options={[1, 1.5, 2, 3, 4, 5].map((v) => ({ v, text: t("cake.kg", { n: String(v).replace(".", ",") }) }))} />
          <Field label={t("cake.text")} placeholder={t("cake.textHint")} value={cake.text} maxLength={100} onChange={(e) => setCake({ ...cake, text: e.target.value })} />
          {cake.photo ? <div className="sample"><img src={cake.photo} alt={t("cake.photo")} /><button type="button" className="link danger" onClick={() => setCake({ ...cake, photo: "" })}>{t("cake.photoOff")}</button></div> : <PhotoButton label={`${t("cake.photoAdd")} (${t("common.optional")})`} onDone={(photo) => setCake((c) => ({ ...c, photo }))} />}
          <Field area label={t("cake.wish")} placeholder={t("cake.wishHint")} value={cake.comment} maxLength={500} onChange={(e) => setCake({ ...cake, comment: e.target.value })} />
        </> : <>
          <div className="row"><b>{t("table.guests")}</b><Stepper label={t("table.guests")} min={1} max={50} value={table.guests} onChange={(by) => setTable((x) => ({ ...x, guests: x.guests + by }))} /></div>
          <Field area label={t("table.wish")} placeholder={t("table.wishHint")} value={table.comment} maxLength={500} onChange={(e) => setTable({ ...table, comment: e.target.value })} />
        </>}
        <h2 className="small">{t(kind === "cake" ? "cake.when" : "order.when")}</h2>
        <WhenField value={at} onChange={setAt} from={from} days={60 - from} />
        <div className="two"><Field label={t("order.name")} value={who.name} maxLength={60} onChange={(e) => setWho({ ...who, name: e.target.value })} /><Field label={t("order.phone")} type="tel" inputMode="tel" placeholder="90 123 45 67" value={who.phone} maxLength={30} onChange={(e) => setWho({ ...who, phone: e.target.value })} /></div>
        <button className="btn wide" disabled={busy}>{busy ? t("common.loading") : t(`${kind}.send`)}</button>
      </>}
    </form>
  );
}
