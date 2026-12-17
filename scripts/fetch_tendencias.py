"""
fetch_tendencias.py — séries para a página /tendencias (indicadores que costumam antecipar os preços).

Corre no GitHub Actions (.github/workflows/update-tendencias.yml) e escreve data/tendencias.json.
Se uma fonte falhar, mantém os valores anteriores dessa série (não apaga o que já existe).

Séries:
  credito     BPstat 12748357 — Montante de novos contratos de empréstimos à habitação (exclui renegociações), M€, mensal
  transacoes  INE 0012785 — Transações (N.º) de alojamentos familiares, Portugal, trimestral: Total (H1), Novos (H11), Existentes (H12)
  avaliacao   INE 0012248 — Valor mediano de avaliação bancária (€/m²), Portugal, mensal: Total, Apartamentos, Moradias
  licencas    INE 0010070 — Fogos licenciados em construções novas para habitação familiar nos últimos 3 meses (N.º), mensal
  concluidos  INE 0003841 — Fogos concluídos em construções novas para habitação familiar (N.º), trimestral

Usage: python scripts/fetch_tendencias.py
"""

import json
import logging
import os
import re
import time
from datetime import datetime, timezone

import requests

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger(__name__)

INE = "https://www.ine.pt/ine/json_indicador/pindica.jsp"
BPSTAT = "https://bpstat.bportugal.pt/data/v1"
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "tendencias.json")

SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "PrecoDasCasas/1.0 (cache bot)"})

MESES = {m: i + 1 for i, m in enumerate(["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
                                          "agosto", "setembro", "outubro", "novembro", "dezembro"])}


def get_json(url, params=None, timeout=90):
    for attempt in range(5):
        try:
            r = SESSION.get(url, params=params, timeout=timeout)
            r.raise_for_status()
            if r.text.lstrip().startswith("<"):
                raise ValueError("resposta em HTML em vez de JSON")
            return r.json()
        except Exception as e:
            if attempt == 4:
                raise
            wait = 4 * 2 ** attempt
            log.warning(f"Tentativa {attempt+1} falhou ({e}); nova tentativa em {wait}s")
            time.sleep(wait)


def period_key(name):
    """'Abril de 2011' → '2011-04'; '1.º Trimestre de 2004' → '2004-Q1'."""
    n = name.strip().lower()
    m = re.match(r"(\d)\.º trimestre de (\d{4})", n)
    if m:
        return f"{m.group(2)}-Q{m.group(1)}"
    m = re.match(r"([a-zç]+) de (\d{4})", n)
    if m and m.group(1) in MESES:
        return f"{m.group(2)}-{MESES[m.group(1)]:02d}"
    raise ValueError(f"período desconhecido: {name}")


def ine(varcd, extra, pick):
    """Devolve {nome_da_linha: [[periodo, valor], ...]} — pick(registo) → nome da linha ou None."""
    params = {"op": "2", "varcd": varcd, "Dim1": "T", "Dim2": "PT", "lang": "PT"}
    params.update(extra)
    j = get_json(INE, params)
    dados = j[0].get("Dados") or {}
    if not dados:
        raise ValueError(f"INE {varcd}: sem dados")
    out = {}
    for per, rows in dados.items():
        k = period_key(per)
        for r in rows:
            if r.get("geocod") != "PT" or r.get("valor") in (None, ""):
                continue
            line = pick(r)
            if line:
                out.setdefault(line, []).append([k, float(r["valor"])])
    for v in out.values():
        v.sort()
    return out


def bpstat(series_id):
    meta = get_json(f"{BPSTAT}/series/", {"series_ids": series_id, "lang": "PT"})[0]
    ds = get_json(f"{BPSTAT}/domains/{meta['domain_ids'][0]}/datasets/{meta['dataset_id']}/",
                  {"lang": "PT", "series_ids": series_id})
    time_role = (ds.get("role", {}).get("time") or ["reference_date"])[0]
    dates = ds["dimension"][time_role]["category"]["index"]
    vals = ds["value"]
    pts = []
    for t, d in enumerate(dates):
        v = vals[t] if isinstance(vals, list) else vals.get(str(t))
        if v is not None:
            pts.append([d[:7], float(v)])
    if len(pts) < 24:
        raise ValueError(f"BPstat {series_id}: só {len(pts)} pontos")
    return pts


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        data = {"series": {}}
    S = data.setdefault("series", {})
    before = json.dumps(S, sort_keys=True)

    jobs = {
        "credito": lambda: {"freq": "M", "unidade": "M€", "fonte": "Banco de Portugal (BPstat 12748357)",
                            "linhas": {"Total": bpstat(12748357)}},
        "transacoes": lambda: {"freq": "Q", "unidade": "N.º", "fonte": "INE (0012785)",
                               "linhas": ine("0012785", {}, lambda r: (
                                   {"H1": "Total", "H11": "Novas", "H12": "Usadas"}.get(r.get("dim_3"))
                                   if r.get("dim_4") == "T" and (r.get("dim_5_t") or "").lower() == "total" else None))},
        "avaliacao": lambda: {"freq": "M", "unidade": "€/m²", "fonte": "INE (0012248)",
                              "linhas": ine("0012248", {}, lambda r: (
                                  {"T": "Total", "1": "Apartamentos", "2": "Moradias"}.get(r.get("dim_3"))))},
        "licencas": lambda: {"freq": "M", "unidade": "N.º (3 meses)", "fonte": "INE (0010070)",
                             "linhas": ine("0010070", {}, lambda r: "Total")},
        "concluidos": lambda: {"freq": "Q", "unidade": "N.º", "fonte": "INE (0003841)",
                               "linhas": ine("0003841", {}, lambda r: "Total")},
    }
    ok = 0
    for key, job in jobs.items():
        try:
            s = job()
            n = {k: len(v) for k, v in s["linhas"].items()}
            log.info(f"{key}: {n}, último {max(v[-1][0] for v in s['linhas'].values())}")
            S[key] = s
            ok += 1
        except Exception as e:
            log.error(f"{key} falhou: {e} — mantém os dados anteriores")
        time.sleep(2)

    if ok and json.dumps(S, sort_keys=True) == before:
        log.info("Sem dados novos")
    elif ok:
        data["atualizado"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        log.info(f"Escrito {OUT} ({ok}/{len(jobs)} séries novas)")
    else:
        raise SystemExit("Nenhuma série descarregada")


if __name__ == "__main__":
    main()
