"""
fetch_avaliacao_mensal.py — histórico mensal da avaliação bancária (INE 0012248) por concelho, para a
estimativa mensal de cada casa em /minhas-casas.

Escreve data/avaliacao_mensal.json:
  {"meses": ["2023-11", …, "2026-10"],
   "pt": {"t": [...], "ap": [...], "mo": [...]},
   "m":  {"<código do concelho>": {"t": [...], "ap": [...], "mo": [...]}, …}}
Valores em €/m², alinhados com "meses" (null quando o INE não publica: poucas avaliações).

Incremental: só descarrega os meses que faltam + os 2 mais recentes (o INE revê). FORCE=1 descarrega tudo.
Usage: python scripts/fetch_avaliacao_mensal.py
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

INE = "https://www.ine.pt/ine/json_indicador"
IND = "0012248"
N_MESES = 36
HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "data", "avaliacao_mensal.json")
HAB = os.path.join(HERE, "..", "data", "habitacao.json")
KEY = {"T": "t", "1": "ap", "2": "mo"}

SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "PrecoDasCasas/1.0 (cache bot)"})


def get_json(url, params, timeout=90):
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


def num(v):
    try:
        return int(round(float(str(v).replace(" ", "").replace(",", "."))))
    except (TypeError, ValueError):
        return None


def months_available():
    meta = get_json(f"{INE}/pindicaMeta.jsp", {"varcd": IND, "lang": "PT"})[0]
    cods = []
    for block in meta["Dimensoes"]["Categoria_Dim"]:
        for cats in block.values():
            for c in cats:
                if str(c.get("dim_num")) == "1" and re.fullmatch(r"S3A\d{6}", c["categ_cod"]):
                    cods.append(c["categ_cod"])
    return sorted(set(cods))[-N_MESES:]


def fetch_month(cod):
    j = get_json(f"{INE}/pindica.jsp", {"op": "2", "varcd": IND, "Dim1": cod, "lang": "PT"})
    out = {}
    for rows in (j[0].get("Dados") or {}).values():
        for r in rows:
            k = KEY.get(str(r.get("dim_3", "")))
            v = num(r.get("valor"))
            if k and v:
                out.setdefault(r.get("geocod"), {})[k] = v
    return out


def main():
    with open(HAB, encoding="utf-8") as f:
        mun_codes = {c for c, g in json.load(f)["geos"].items() if g["l"] == 5} | {"PT"}
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f)
    except (FileNotFoundError, ValueError):
        old = {"meses": [], "pt": {}, "m": {}}

    cods = months_available()
    meses = [f"{c[3:7]}-{c[7:9]}" for c in cods]
    # tabela antiga → {mes: {geo: {k: v}}}
    table = {}
    for i, mes in enumerate(old.get("meses", [])):
        for geo, ser in [("PT", old.get("pt", {}))] + list(old.get("m", {}).items()):
            for k, arr in ser.items():
                if i < len(arr) and arr[i] is not None:
                    table.setdefault(mes, {}).setdefault(geo, {})[k] = arr[i]

    force = bool(os.environ.get("FORCE"))
    todo = [c for c, m in zip(cods, meses) if force or m not in table or m in meses[-2:]]
    log.info(f"{len(cods)} meses no INE ({meses[0]} a {meses[-1]}); a descarregar {len(todo)}")
    for c in todo:
        mes = f"{c[3:7]}-{c[7:9]}"
        try:
            data = fetch_month(c)
            if len(data) < 100:
                raise ValueError(f"só {len(data)} zonas")
            table[mes] = data
            log.info(f"{mes}: {len(data)} zonas")
        except Exception as e:
            log.error(f"{mes} falhou: {e} — mantém o anterior")
        time.sleep(1.5)

    meses = [m for m in meses if m in table]
    if len(meses) < 12:
        raise SystemExit(f"Só {len(meses)} meses — não escrevo.")

    def series(geo):
        out = {}
        for k in ("t", "ap", "mo"):
            arr = [table[m].get(geo, {}).get(k) for m in meses]
            if any(v is not None for v in arr):
                out[k] = arr
        return out

    res = {
        "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "fonte": "INE, valor mediano de avaliação bancária na habitação (€/m²), mensal, por município — indicador 0012248",
        "meses": meses,
        "pt": series("PT"),
        "m": {g: s for g in sorted(mun_codes - {"PT"}) if (s := series(g))},
    }
    new = json.dumps(res, ensure_ascii=False, separators=(",", ":"))
    try:
        with open(OUT, encoding="utf-8") as f:
            o = json.load(f)
        o.pop("atualizado", None)
        cmp = dict(res); cmp.pop("atualizado")
        if o == cmp:
            log.info("Sem alterações.")
            return
    except (FileNotFoundError, ValueError):
        pass
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(new)
    log.info(f"Escrito {OUT}: {len(meses)} meses, {len(res['m'])} concelhos")


if __name__ == "__main__":
    main()
