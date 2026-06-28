import { useEffect, useMemo, useState, useCallback } from "react";
import { useAdminData } from "../context/AdminDataContext";
import { usePoints } from "../context/PointsContext";
import { labResultsAPI } from "../services/api";

/**
 * Tendances « Environnement 1 ».
 *
 * Affiche, sur UN seul graphe, tous les points de l'Environnement 1 (libellés
 * commençant par « 1. ») sous forme de courbes UFC/cm² par SEMAINE (S1 → S52),
 * avec une ligne « Cible » au seuil de l'environnement (10 UFC/cm²). Les
 * mesures viennent de l'historique réel (point_history) : à chaque import de
 * bulletin, une nouvelle semaine apparaît et la courbe se prolonge — exactement
 * comme la feuille de tendances Excel.
 *
 * Volontairement limité à l'Environnement 1 dans cette première version
 * (ENV_PREFIX / SEUIL ci-dessous) ; généralisable aux env. 2-4 ensuite.
 */
const ENV_PREFIX = "1.";   // points 1.x.x
const ENV_LABEL  = "Environnement 1";
const SEUIL      = 10;     // UFC/cm² — cible/limite de conformité E1
const WEEKS      = 52;

// Palette de couleurs distinctes (cycle si plus de points).
const PALETTE = [
  "#2563eb", "#dc2626", "#16a34a", "#7c3aed", "#0891b2", "#ea580c",
  "#1e3a8a", "#9d174d", "#4d7c0f", "#b45309", "#0f766e", "#be123c",
  "#4338ca", "#15803d", "#a16207", "#6d28d9", "#0e7490", "#c2410c",
];

// Numéro de semaine ISO (1..53) d'une date.
function isoWeek(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((date - firstThursday) / 86400000 -
        3 +
        ((firstThursday.getUTCDay() + 6) % 7)) /
        7
    );
  return Math.min(Math.max(week, 1), WEEKS);
}

export default function EnvironmentTrendChart() {
  const { zones } = useAdminData();
  const { pointsByZone } = usePoints();

  const [points, setPoints] = useState([]); // [{ pointId, label, description, weekly: Map<week, ufc> }]
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    const mapZones = (zones || []).filter((z) => z.mapId);
    if (mapZones.length === 0) { setPoints([]); return; }
    setLoading(true);
    setError(null);
    try {
      const perZone = await Promise.all(
        mapZones.map((z) => labResultsAPI.getPointHistory(z.mapId).catch(() => []))
      );
      const collected = [];
      for (const arr of perZone) {
        for (const p of arr || []) {
          // Code du point = 1er token du libellé (ex. « 1.2.2 Ouverture vanne »
          // → « 1.2.2 »), avec repli sur l'identifiant. On ne garde QUE
          // l'Environnement 1 (codes « 1.x »). Les PA1–PA10 (plaques d'air) et
          // « Salmo » sont communs aux 4 environnements dans le fichier de
          // référence : on les exclut de la vue spécifique à l'Env 1, sinon ils
          // mélangeraient les environnements.
          const code = String(p.label || p.pointId || "").trim().split(/\s+/)[0];
          if (!code.startsWith(ENV_PREFIX)) continue; // Environnement 1 seulement
          const weekly = new Map(); // semaine -> ufc (max si plusieurs la même semaine)
          for (const s of p.series || []) {
            if (s.ufc === null || s.ufc === undefined || !s.date) continue;
            const w = isoWeek(new Date(s.date));
            const v = Number(s.ufc);
            weekly.set(w, weekly.has(w) ? Math.max(weekly.get(w), v) : v);
          }
          if (weekly.size > 0) {
            collected.push({
              pointId: p.pointId,
              label: p.label,
              description: p.description || "",
              weekly,
            });
          }
        }
      }
      collected.sort((a, b) => a.label.localeCompare(b.label, "fr", { numeric: true }));
      setPoints(collected);
    } catch (e) {
      setError("Impossible de charger l'historique.");
    } finally {
      setLoading(false);
    }
  }, [zones]);

  // Charge au montage ET se met à jour à chaque import (pointsByZone change
  // après reloadPoints) → la courbe se prolonge automatiquement.
  useEffect(() => { load(); }, [load, pointsByZone]);

  const yMax = useMemo(() => {
    let m = SEUIL;
    for (const p of points) for (const v of p.weekly.values()) m = Math.max(m, v);
    return Math.max(10, Math.ceil(m / 5) * 5);
  }, [points]);

  // Géométrie SVG (viewBox responsive)
  // Axe des semaines borné aux données réelles : de la première à la dernière
  // semaine mesurée (et non figé sur 52). Évite un axe étiré sur toute l'année
  // quand seuls quelques bulletins ont été importés.
  const { minWeek, maxWeek } = useMemo(() => {
    let mn = Infinity, mx = -Infinity;
    for (const p of points) for (const w of p.weekly.keys()) { if (w < mn) mn = w; if (w > mx) mx = w; }
    if (!isFinite(mn)) return { minWeek: 1, maxWeek: 1 };
    if (mn === mx) return { minWeek: Math.max(1, mn - 1), maxWeek: mx + 1 };
    return { minWeek: mn, maxWeek: mx };
  }, [points]);

  const W = 1200, H = 400;
  const mL = 46, mR = 16, mT = 22, mB = 48;
  const plotW = W - mL - mR;
  const plotH = H - mT - mB;
  const span = Math.max(1, maxWeek - minWeek);
  const xFor = (week) => mL + ((week - minWeek) / span) * plotW;
  const yFor = (v) => mT + (1 - v / yMax) * plotH;
  const yBase = mT + plotH;

  const yTicks = [];
  for (let v = 0; v <= yMax; v += 5) yTicks.push(v);

  const hasData = points.length > 0;

  return (
    <div style={{ padding: "8px 4px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 4 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, color: "var(--txt, #1a2e3b)" }}>
            Tendances — {ENV_LABEL}
          </h2>
          <div style={{ fontSize: 13, color: "var(--txt3, #667085)" }}>
            UFC/cm² par point, semaine par semaine · cible {SEUIL} UFC/cm²
          </div>
        </div>
        <button
          onClick={load}
          disabled={loading}
          style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid var(--bd, #d7ded9)",
                   background: "#fff", cursor: loading ? "default" : "pointer", fontSize: 13 }}
        >
          {loading ? "Chargement…" : "Actualiser"}
        </button>
      </div>

      {error && <div style={{ color: "#b42318", fontSize: 13, margin: "8px 0" }}>{error}</div>}

      {!hasData && !loading ? (
        <div style={{ padding: "48px 16px", textAlign: "center", color: "var(--txt3, #667085)",
                      border: "1px dashed var(--bd, #d7ded9)", borderRadius: 12, marginTop: 8 }}>
          Aucune mesure pour l'{ENV_LABEL} pour l'instant.<br />
          Importez des bulletins : chaque import ajoute une semaine et la courbe se trace.
        </div>
      ) : (
        <>
          <div style={{ width: "100%", overflowX: "auto", border: "1px solid var(--bd, #eef2f5)", borderRadius: 12, background: "#fff", padding: 8 }}>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", minWidth: 760, display: "block" }}>
              {/* Grille horizontale + libellés Y */}
              {yTicks.map((v) => (
                <g key={`y${v}`}>
                  <line x1={mL} y1={yFor(v)} x2={W - mR} y2={yFor(v)} stroke="#eef0f3" strokeWidth="1" />
                  <text x={mL - 8} y={yFor(v) + 4} textAnchor="end" fontSize="11" fill="#98a2b3">{v}</text>
                </g>
              ))}

              {/* Axe X + libellés de semaines */}
              <line x1={mL} y1={yBase} x2={W - mR} y2={yBase} stroke="#d0d5dd" strokeWidth="1" />
              {(() => {
                const total = maxWeek - minWeek + 1;
                const step = total <= 32 ? 1 : Math.ceil(total / 32);
                const ticks = [];
                for (let w = minWeek; w <= maxWeek; w += step) ticks.push(w);
                if (ticks[ticks.length - 1] !== maxWeek) ticks.push(maxWeek);
                return ticks.map((w) => (
                  <text key={`w${w}`} x={xFor(w)} y={yBase + 16} textAnchor="middle" fontSize="9" fill="#98a2b3">{w}</text>
                ));
              })()}
              <text x={mL} y={H - 6} fontSize="11" fill="#667085">Semaine →</text>

              {/* Ligne Cible / seuil */}
              <line x1={mL} y1={yFor(SEUIL)} x2={W - mR} y2={yFor(SEUIL)} stroke="#7c3aed" strokeWidth="1.5" strokeDasharray="6 4" />
              <text x={W - mR} y={yFor(SEUIL) - 5} textAnchor="end" fontSize="11" fill="#7c3aed" fontWeight="600">Cible {SEUIL}</text>

              {/* Courbes par point */}
              {points.map((p, idx) => {
                const color = PALETTE[idx % PALETTE.length];
                const pts = [...p.weekly.entries()].sort((a, b) => a[0] - b[0]);
                const dStr = pts.map(([w, v], i) => `${i === 0 ? "M" : "L"} ${xFor(w).toFixed(1)} ${yFor(v).toFixed(1)}`).join(" ");
                return (
                  <g key={p.pointId}>
                    {pts.length > 1 && <path d={dStr} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />}
                    {pts.map(([w, v]) => (
                      <circle key={`${p.pointId}-${w}`} cx={xFor(w)} cy={yFor(v)} r="2.6" fill={color}>
                        <title>{`${p.label} — S${w} : ${v} UFC/cm²`}</title>
                      </circle>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Légende */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", marginTop: 10 }}>
            {points.map((p, idx) => (
              <span key={p.pointId} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--txt2, #344054)" }}>
                <span style={{ width: 12, height: 3, borderRadius: 2, background: PALETTE[idx % PALETTE.length], display: "inline-block" }} />
                <strong style={{ fontWeight: 600 }}>{p.label}</strong>
                {p.description ? <span style={{ color: "var(--txt3, #98a2b3)" }}>{p.description}</span> : null}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}