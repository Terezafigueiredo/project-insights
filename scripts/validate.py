"""Validação funcional do dashboard (Playwright) + conferência independente dos cálculos.

Uso:  python scripts/validate.py          (gera screenshots em screenshots/)
Requer: pip install playwright openpyxl && python -m playwright install chromium
"""
import functools
import http.server
import threading
from datetime import date
from pathlib import Path

from openpyxl import load_workbook
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
REF = date(2026, 12, 16)

# ---------- cálculo de referência em Python, direto da planilha ----------
ws = load_workbook(ROOT / "data" / "projetos_ficticios.xlsx")["Projetos"]
head = [c.value for c in ws[1]]
rows = [dict(zip(head, [c.value for c in r])) for r in ws.iter_rows(min_row=2)]
d = lambda v: v.date() if v else None
for r in rows:
    for k in ("Data de início", "Prazo original", "Prazo atualizado", "Data de conclusão", "Última atualização"):
        r[k] = d(r[k])
st = lambda s: sum(r["Status"] == s for r in rows)
active = [r for r in rows if r["Status"] in ("Em execução", "Pendente") and not r["Data de conclusão"]]
late = [r for r in active if (r["Prazo atualizado"] or r["Prazo original"]) and (r["Prazo atualizado"] or r["Prazo original"]) < REF]
pr = [r for r in rows if r["Prazo original"] and r["Prazo atualizado"] and r["Prazo atualizado"] > r["Prazo original"]]
expected = {
    "total": len(rows), "done": st("Concluído"), "run": st("Em execução"), "pend": st("Pendente"),
    "back": st("Backlog"), "canc": st("Cancelado"),
    "rate": round(100 * st("Concluído") / (len(rows) - st("Cancelado")), 1),
    "late": len(late), "pr": len(pr),
    "avg": round(sum((r["Prazo atualizado"] - r["Prazo original"]).days for r in pr) / len(pr)),
    "aurora": sum(r["Equipe"] == "Equipe Aurora" for r in rows),
    "aurora_backlog": sum(r["Equipe"] == "Equipe Aurora" and r["Status"] == "Backlog" for r in rows),
}

# ---------- servidor local ----------
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


handler = functools.partial(Quiet, directory=str(ROOT))
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/index.html"

num = lambda s: float(s.replace(".", "").replace(",", ".").replace("%", "").replace(" dias", "").strip())
shots = ROOT / "screenshots"
shots.mkdir(exist_ok=True)
errors, fails = [], []


def check(name, got, want):
    ok = abs(got - want) < 0.051
    print(f"{'OK ' if ok else 'ERRO'}  {name:<28} painel={got}  esperado={want}")
    if not ok:
        fails.append(name)


with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL + "?vazio")
    pg.screenshot(path=shots / "01-abertura.png")
    pg.click("#btnDemo2")
    pg.wait_for_selector("#panel:not([hidden])")
    pg.wait_for_timeout(1200)
    k = lambda key: num(pg.locator(f'[data-key="kpi-{key}"]').inner_text())
    for key in ("total", "done", "run", "pend", "back", "canc", "rate"):
        check("Visão geral · " + key, k(key), expected[key])
    print("auditoria:", pg.inner_text("#auditSummary"))
    pg.screenshot(path=shots / "02-visao-geral.png", full_page=True)

    pg.click('[data-tab="2"]'); pg.wait_for_timeout(1000)
    for key in ("late", "pr", "avg"):
        check("Prazos · " + key, k(key), expected[key])
    pg.screenshot(path=shots / "04-prazos-e-atencao.png")

    # filtros integrados: equipe + status
    pg.click('[data-tab="0"]'); pg.wait_for_timeout(300)
    pg.select_option("#f_equipe", "Equipe Aurora"); pg.wait_for_timeout(1000)
    check("Filtro equipe · total", k("total"), expected["aurora"])
    pg.click('.kpi[data-value="Backlog"]'); pg.wait_for_timeout(1000)
    check("Equipe+Backlog · total", k("total"), expected["aurora_backlog"])
    print("chips:", pg.inner_text("#chips").replace("\n", " "))
    pg.click("#btnClear"); pg.wait_for_timeout(1000)
    check("Limpar filtros · total", k("total"), expected["total"])

    pg.fill("#q", "portal"); pg.wait_for_timeout(1200)
    want_q = sum("portal" in (r["Projeto"] + " " + r["ID"] + " " + (r["Último andamento"] or "") + " " + (r["Descrição"] or "")).lower() for r in rows)
    check("Pesquisa 'portal'", k("total"), want_q)
    pg.click("#btnClear"); pg.wait_for_timeout(600)

    pg.click('[data-tab="1"]'); pg.wait_for_timeout(1000)
    pg.screenshot(path=shots / "03-equipes.png")
    pg.click('[data-tab="3"]'); pg.wait_for_timeout(1000)
    pg.screenshot(path=shots / "05-entregas.png")
    pg.click('[data-tab="4"]'); pg.wait_for_timeout(800)
    pg.click(".pt tbody tr >> nth=0"); pg.wait_for_timeout(700)
    pg.screenshot(path=shots / "06-detalhe-projeto.png")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    pg.click('[data-sort="pct"]'); pg.wait_for_timeout(300)

    with pg.expect_download() as dl:
        pg.click("#btnCsv")
    csv = Path(dl.value.path()).read_text(encoding="utf-8-sig").splitlines()
    check("CSV · linhas", len(csv) - 1, expected["total"])

    m = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    m.goto(URL); m.wait_for_selector("#panel:not([hidden])"); m.wait_for_timeout(1200)
    m.screenshot(path=shots / "07-mobile.png")

    f = b.new_page()
    f.on("pageerror", lambda e: errors.append("file:// " + str(e)))
    f.goto((ROOT / "index.html").as_uri()); f.wait_for_selector("#panel:not([hidden])"); f.wait_for_timeout(1200)
    check("file:// (offline) · total", num(f.locator('[data-key="kpi-total"]').inner_text()), expected["total"])
    a = b.new_page()
    a.goto(URL); a.wait_for_selector("#panel:not([hidden])"); a.wait_for_timeout(1200)
    check("Carregamento automático · total", num(a.locator('[data-key="kpi-total"]').inner_text()), expected["total"])
    print("taxa (subtítulo):", a.locator('.kpi:has([data-key="kpi-rate"]) small').inner_text())
    with a.expect_download() as dx:
        a.click("#btnXlsx")
    check("Download da planilha · bytes", Path(dx.value.path()).stat().st_size, (ROOT / "data" / "projetos_ficticios.xlsx").stat().st_size)
    b.close()
srv.shutdown()
print("Erros de console:", errors or "nenhum")
print("RESULTADO:", "tudo certo" if not fails and not errors else f"falhas: {fails}")
