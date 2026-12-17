"""Gera a base sintética de demonstração do Project Insights.

Todos os nomes, equipes, gerentes e projetos são fictícios.
Saídas:
  data/projetos_ficticios.xlsx  -> planilha usada na importação
  js/demo-data.js               -> mesma base, para abrir o painel direto do disco (file://)

Uso:  python scripts/generate_data.py
"""
import json
import random
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
REF = date(2026, 12, 16)          # data de referência da base fictícia
TOTAL = 450
rng = random.Random(20261216)

TEAMS = {
    "Aurora": (["Helena Duarte", "Caio Valença"], "Sistemas"),
    "Órion": (["Marina Seixas", "Otávio Brandt", "Lívia Moraes"], "Dados e Analytics"),
    "Vega": (["Beatriz Fontana", "Igor Sampaio"], "Infraestrutura"),
    "Lyra": (["Clara Mendonça", "Tomás Ribeiro"], "Experiência Digital"),
    "Atlas": (["Paula Vasconcelos", "Rafael Quintela", "Sofia Arantes"], "Segurança da Informação"),
    "Nova": (["Daniel Prado", "Júlia Castelo"], "Automação"),
}
TEAM_WEIGHTS = {"Aurora": 95, "Órion": 80, "Vega": 70, "Lyra": 65, "Atlas": 60, "Nova": 80}

AREAS = ["Financeiro", "Pessoas", "Jurídico", "Atendimento", "Operações", "Comunicação",
         "Planejamento", "Logística", "Compras", "Tecnologia"]
AREA_W = [14, 12, 8, 13, 12, 6, 9, 8, 8, 10]

CATEGORIES = {
    "Sistemas": (["Modernização do sistema de {o}", "Novo módulo de {o}", "Integração do ERP com {o}",
                  "Migração do sistema de {o}"],
                 ["contratos", "compras", "patrimônio", "folha de pagamento", "protocolo", "agenda corporativa",
                  "frota", "almoxarifado", "ouvidoria", "eventos", "viagens", "convênios", "orçamento",
                  "gestão documental"]),
    "Dados e Analytics": (["Painel de indicadores de {o}", "Data mart de {o}", "Qualidade de dados de {o}",
                           "Modelo de previsão de {o}"],
                          ["atendimento", "custos", "contratos", "pessoal", "demandas", "estoque", "orçamento",
                           "capacitação", "satisfação", "processos", "frota", "compras", "projetos"]),
    "Infraestrutura": (["Migração para nuvem de {o}", "Atualização do parque de {o}",
                        "Alta disponibilidade de {o}", "Monitoramento de {o}"],
                       ["servidores", "rede sem fio", "armazenamento", "backup", "estações de trabalho",
                        "telefonia", "banco de dados", "links de comunicação", "datacenter", "impressão",
                        "videoconferência", "aplicações legadas"]),
    "Experiência Digital": (["Redesenho do portal de {o}", "Aplicativo de {o}", "Jornada digital de {o}",
                             "Acessibilidade do portal de {o}"],
                            ["serviços", "atendimento", "carreiras", "transparência", "agendamentos",
                             "ouvidoria", "capacitação", "notícias", "autoatendimento", "fornecedores",
                             "eventos"]),
    "Segurança da Informação": (["Gestão de identidades em {o}", "Plano de continuidade de {o}",
                                 "Adequação à LGPD em {o}", "Autenticação multifator em {o}",
                                 "Cofre de senhas para {o}"],
                                ["sistemas internos", "serviços em nuvem", "atendimento", "pessoal",
                                 "contratos", "estações de trabalho", "acesso remoto", "aplicações web",
                                 "bancos de dados"]),
    "Automação": (["Automação de {o}", "Robô de {o}", "Fluxo digital de {o}", "Assinatura eletrônica em {o}"],
                  ["conciliação financeira", "cadastro de fornecedores", "solicitações de férias",
                   "emissão de certidões", "relatórios gerenciais", "triagem de demandas", "reembolsos",
                   "controle de ponto", "gestão de contratos", "notificações", "pedidos de compra"]),
    "Governança de TI": (["Catálogo de serviços de {o}", "Gestão de demandas de {o}",
                          "Revisão de processos de {o}", "Inventário de {o}"],
                         ["TI", "software", "infraestrutura", "contratos de TI", "aplicações", "dados",
                          "atendimento", "projetos"]),
}

DESC = {
    "Sistemas": "Evolução da solução de {o} para simplificar rotinas e reduzir retrabalho da área de {a}.",
    "Dados e Analytics": "Consolidação de dados de {o} para apoiar decisões da área de {a} com informações confiáveis.",
    "Infraestrutura": "Melhoria da infraestrutura de {o} para ampliar estabilidade e segurança dos serviços usados por {a}.",
    "Experiência Digital": "Nova experiência digital de {o}, com foco em clareza, acessibilidade e autonomia do público de {a}.",
    "Segurança da Informação": "Fortalecimento de controles de segurança em {o}, alinhado às necessidades da área de {a}.",
    "Automação": "Automação do fluxo de {o} para diminuir etapas manuais na área de {a}.",
    "Governança de TI": "Organização e padronização de {o}, com regras claras de priorização para {a}.",
}

PROGRESS_NOTES = {
    "Concluído": ["Entrega homologada pela área demandante.", "Implantação concluída e operação assistida encerrada.",
                  "Projeto encerrado com termo de aceite assinado.", "Solução em produção e documentação entregue."],
    "Em execução": ["Desenvolvimento da sprint {n} em andamento.", "Testes integrados em execução com a área demandante.",
                    "Homologação agendada com a área demandante.", "Ajustes de requisitos validados com a área.",
                    "Configuração do ambiente de produção em andamento.", "Treinamento dos usuários-chave em preparação."],
    "Pendente": ["Aguardando retorno da área demandante para validação.", "Aguardando contratação de fornecedor.",
                 "Dependência de infraestrutura em análise.", "Aguardando definição do comitê de priorização.",
                 "Aguardando liberação de acesso a sistema externo."],
    "Backlog": ["Demanda registrada e aguardando priorização.", "Escopo preliminar em levantamento.",
                "Estimativa de esforço em elaboração."],
    "Cancelado": ["Cancelado após revisão de prioridades.", "Demanda incorporada a outro projeto.",
                  "Cancelado a pedido da área demandante."],
}

STATUS_W = {"Concluído": 37, "Em execução": 27, "Pendente": 9, "Backlog": 16, "Cancelado": 11}
PRIORITY_W = {"Crítica": 8, "Alta": 30, "Média": 42, "Baixa": 20}


def pick(weights):
    keys = list(weights)
    return rng.choices(keys, weights=[weights[k] for k in keys])[0]


def d(y, m, dd):
    return date(y, m, dd)


def rand_date(a, b):
    return a + timedelta(days=rng.randint(0, (b - a).days))


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


used_names = set()


def project_name(cat):
    templates, objects = CATEGORIES[cat]
    for _ in range(40):
        o = rng.choice(objects)
        name = rng.choice(templates).format(o=o)
        if name not in used_names:
            used_names.add(name)
            return name, o
    base = rng.choice(templates).format(o=o)
    phase = 2
    while f"{base} — Fase {phase}" in used_names:
        phase += 1
    name = f"{base} — Fase {phase}"
    used_names.add(name)
    return name, o


def make(i):
    team = pick(TEAM_WEIGHTS)
    managers, main_cat = TEAMS[team]
    cat = main_cat if rng.random() < 0.72 else rng.choice(list(CATEGORIES))
    area = rng.choices(AREAS, weights=AREA_W)[0]
    status = pick(STATUS_W)
    name, obj = project_name(cat)
    row = dict(
        id=f"PRJ-{i:04d}", projeto=name, area=area, categoria=cat, prioridade=pick(PRIORITY_W),
        status=status, equipe=f"Equipe {team}", gerente=rng.choice(managers), percentual=0,
        inicio=None, prazo_original=None, prazo_atualizado=None, conclusao=None, ultima_atualizacao=None,
        descricao=DESC[cat].format(o=obj, a=area), andamento=rng.choice(PROGRESS_NOTES[status]).format(n=rng.randint(3, 14)),
    )

    if status == "Concluído":
        # entregas distribuídas de mar/2025 até dez/2026, com leve concentração no fim de ano
        month_pool = [(2025, m) for m in range(3, 13)] + [(2026, m) for m in range(1, 13)]
        wts = [3 + k * 0.25 + (2.5 if m == 12 else 0) + (1.2 if m in (6, 11) else 0) for k, (y, m) in enumerate(month_pool)]
        y, m = rng.choices(month_pool, weights=wts)[0]
        last = REF.day - 2 if (y, m) == (REF.year, REF.month) else 28
        concl = d(y, m, rng.randint(1, last))
        actual = rng.randint(60, 330)
        start = concl - timedelta(days=actual)
        planned = int(actual * rng.uniform(0.78, 1.12))
        po = start + timedelta(days=planned)
        pa = po
        if concl > po and rng.random() < 0.7:
            pa = po + timedelta(days=clamp((concl - po).days + rng.randint(-10, 25), 10, 150))
        elif rng.random() < 0.12:
            pa = po + timedelta(days=rng.randint(15, 60))
        row.update(percentual=100, inicio=start, prazo_original=po, prazo_atualizado=pa, conclusao=concl,
                   ultima_atualizacao=min(REF, concl + timedelta(days=rng.randint(0, 9))))
    elif status in ("Em execução", "Pendente"):
        start = REF - timedelta(days=int(clamp(rng.expovariate(1 / 170), 20, 560)))
        planned = rng.randint(120, 420)
        po = start + timedelta(days=planned)
        pa = po
        if rng.random() < (0.42 if status == "Em execução" else 0.55):
            pa = po + timedelta(days=rng.randint(20, 150))
        elapsed = (REF - start).days
        base = elapsed / max(1, (pa - start).days) * 100
        lo, hi = (5, 95) if status == "Em execução" else (10, 85)
        pct = int(clamp(base * rng.uniform(0.7, 1.05), lo, hi) // 5 * 5) or lo
        gap = int(rng.expovariate(1 / (5 if status == "Em execução" else 13)))
        upd = max(start, REF - timedelta(days=min(gap, 75)))
        row.update(percentual=pct, inicio=start, prazo_original=po, prazo_atualizado=pa, ultima_atualizacao=upd)
    elif status == "Backlog":
        po = rand_date(d(2027, 2, 1), d(2027, 12, 15)) if rng.random() < 0.6 else None
        row.update(percentual=0, prazo_original=po, prazo_atualizado=po,
                   ultima_atualizacao=rand_date(d(2026, 3, 1), d(2026, 12, 12)))
    else:  # Cancelado
        started = rng.random() < 0.7
        start = rand_date(d(2025, 2, 1), d(2026, 8, 31)) if started else None
        anchor = start or rand_date(d(2025, 2, 1), d(2026, 8, 31))
        po = anchor + timedelta(days=rng.randint(90, 300))
        cancel = min(REF, anchor + timedelta(days=rng.randint(30, 200)))
        row.update(percentual=(rng.randint(1, 12) * 5 if started else 0), inicio=start, prazo_original=po,
                   prazo_atualizado=po, ultima_atualizacao=cancel)
    return row


rows = [make(i) for i in range(1, TOTAL + 1)]

# ---------- checagens de coerência ----------
for r in rows:
    if r["status"] == "Concluído":
        assert r["percentual"] == 100 and r["conclusao"] and r["inicio"] < r["conclusao"] <= REF
    else:
        assert r["conclusao"] is None and r["percentual"] < 100
    if r["status"] == "Backlog":
        assert r["inicio"] is None and r["percentual"] == 0
    if r["prazo_original"]:
        assert r["prazo_atualizado"] >= r["prazo_original"]
    if r["inicio"]:
        assert r["prazo_original"] > r["inicio"] and r["ultima_atualizacao"] >= r["inicio"]
    assert r["ultima_atualizacao"] <= REF
assert len({r["projeto"] for r in rows}) == TOTAL

# ---------- planilha ----------
HEAD = [("id", "ID"), ("projeto", "Projeto"), ("area", "Área"), ("categoria", "Categoria"),
        ("prioridade", "Prioridade"), ("status", "Status"), ("equipe", "Equipe"), ("gerente", "Gerente"),
        ("percentual", "% de conclusão"), ("inicio", "Data de início"), ("prazo_original", "Prazo original"),
        ("prazo_atualizado", "Prazo atualizado"), ("conclusao", "Data de conclusão"),
        ("ultima_atualizacao", "Última atualização"), ("descricao", "Descrição"), ("andamento", "Último andamento")]
WIDTH = [11, 46, 14, 24, 11, 13, 15, 20, 15, 14, 15, 16, 17, 17, 70, 52]

wb = Workbook()
ws = wb.active
ws.title = "Projetos"
ws.append([h for _, h in HEAD])
for r in rows:
    ws.append([datetime.combine(r[k], datetime.min.time()) if isinstance(r[k], date) else r[k] for k, _ in HEAD])
head_fill = PatternFill("solid", fgColor="3B1F5E")
for c in ws[1]:
    c.font = Font(bold=True, color="FFFFFF")
    c.fill = head_fill
    c.alignment = Alignment(vertical="center")
for i, w in enumerate(WIDTH, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
for col in range(10, 15):
    for cell in ws.iter_cols(min_col=col, max_col=col, min_row=2):
        for c in cell:
            c.number_format = "DD/MM/YYYY"
ws.freeze_panes = "C2"
ws.auto_filter.ref = ws.dimensions

about = wb.create_sheet("Sobre")
for line in [["Project Insights — base de demonstração"], ["Dados fictícios para fins demonstrativos."],
             ["Nomes de projetos, equipes e gerentes foram gerados e não representam pessoas ou organizações reais."],
             [f"Data de referência dos dados: {REF.strftime('%d/%m/%Y')}"], [f"Registros: {TOTAL}"]]:
    about.append(line)
about["A1"].font = Font(bold=True, size=14, color="3B1F5E")
about.column_dimensions["A"].width = 100

wb.properties.creator = "Project Insights"
wb.properties.title = "Projetos fictícios"
(ROOT / "data").mkdir(exist_ok=True)
wb.save(ROOT / "data" / "projetos_ficticios.xlsx")

# ---------- js para uso offline ----------
js_rows = [{k: (v.isoformat() if isinstance(v, date) else v) for k, v in r.items()} for r in rows]
payload = json.dumps({"reference": REF.isoformat(), "rows": js_rows}, ensure_ascii=False, separators=(",", ":"))
(ROOT / "js" / "demo-data.js").parent.mkdir(exist_ok=True)
(ROOT / "js" / "demo-data.js").write_text(
    "/* Base fictícia gerada por scripts/generate_data.py — dados para fins demonstrativos. */\n"
    f"window.PI_DEMO={payload};\n", encoding="utf-8")

from collections import Counter
print("status", Counter(r["status"] for r in rows))
print("equipes", Counter(r["equipe"] for r in rows))
act = [r for r in rows if r["status"] in ("Em execução", "Pendente")]
print("vencidos", sum(r["prazo_atualizado"] < REF for r in act), "de", len(act))
print("prorrogados", sum(bool(r["prazo_original"]) and r["prazo_atualizado"] > r["prazo_original"] for r in rows))
