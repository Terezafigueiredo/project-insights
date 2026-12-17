"""Gera os recursos visuais do README: capa (PNG) e botões (SVG).

Uso: python scripts/build_assets.py   (depois de scripts/validate.py, que atualiza as capturas)
"""
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "assets"

BUTTONS = {
    "botao-demo.svg": ("Ver demonstração", "▶", True),
    "botao-planilha.svg": ("Baixar planilha fictícia", "↓", False),
    "button-demo.svg": ("Live demo", "▶", True),
    "button-download.svg": ("Download sample spreadsheet", "↓", False),
}


def button(label, icon, primary):
    w = 64 + int(len(label) * 10.4)
    bg, fg, stroke = ("#5B2D8E", "#FFFFFF", "#C29A3F") if primary else ("#FFFFFF", "#3B1F5E", "#CDBDF3")
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="48" viewBox="0 0 {w} 48" role="img" aria-label="{label}">
  <rect x="1" y="1" width="{w - 2}" height="46" rx="12" fill="{bg}" stroke="{stroke}" stroke-width="1.5"/>
  <text x="24" y="30" font-family="Segoe UI, Inter, Helvetica, Arial, sans-serif" font-size="16" font-weight="600" fill="{"#E9D7A8" if primary else "#C29A3F"}">{icon}</text>
  <text x="44" y="30" font-family="Segoe UI, Inter, Helvetica, Arial, sans-serif" font-size="16" font-weight="600" fill="{fg}">{label}</text>
</svg>
'''


ASSETS.mkdir(parents=True, exist_ok=True)
for name, args in BUTTONS.items():
    (ASSETS / name).write_text(button(*args), encoding="utf-8")

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1280, "height": 640})
    pg.goto((ASSETS / "cover.html").as_uri())
    pg.wait_for_timeout(300)
    pg.screenshot(path=ASSETS / "capa.png")
    b.close()
print("Recursos gerados em", ASSETS)
