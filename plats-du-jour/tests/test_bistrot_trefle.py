import asyncio
import sys
from datetime import date
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import main
import messages
import run_state
from scrapers import bistrot_trefle as trefle

CARTE = "Nous sommes ouverts. Pas de plats du jour. Carte uniquement. Merci de votre compréhension."
# Menu réel resté en ligne la semaine du 28 décembre 2026, pendant la fermeture.
MENU = ["Basse côte rôtie", "Burger de poulet. Potatoes et gratin de blettes.", CARTE, "Fermé.", "Poulet fermier"]
FERMETURE = {"from": "2026-12-28T12:40:00+01:00", "to": "2027-01-03T12:00:00+01:00"}


@pytest.fixture
def api(monkeypatch):
    def regler(jour, menu=MENU, periodes=()):
        class FausseDate(date):
            @classmethod
            def today(cls):
                return cls.fromisoformat(jour)

        produits = []
        for nom_jour, plat in zip(trefle.DAY_NAMES, menu):
            for nom, prix in ((f"PLAT DU JOUR + DESSERT - {nom_jour}", 14.9), (f"PLAT DU JOUR - {nom_jour}", 11.9)):
                produits.append({"name": nom, "description": plat, "price": prix, "section": {"id": trefle.SECTION_ID}})
        data = {"data": {"items": {"menus": [{"inactivePeriods": list(periodes), "sections": produits}]}}}
        monkeypatch.setattr(trefle, "date", FausseDate)
        monkeypatch.setattr(trefle, "_fetch_outlet_data", lambda: data)
    return regler


def test_plat_du_jour_hors_fermeture(api):
    api("2026-12-22")
    assert trefle.scrape() == {"restaurant": "Le Bistrot Trèfle", "plat": MENU[1], "prix": "11.9€"}
    api("2027-01-05", periodes=[FERMETURE])
    assert trefle.scrape()["plat"] == MENU[1]


def test_burger_du_29_decembre_masque_par_la_fermeture_datee(api):
    api("2026-12-29", periodes=[FERMETURE])
    assert trefle.scrape() == {"restaurant": "Le Bistrot Trèfle", "plat": None, "prix": None,
                               "statut": "Fermé jusqu'au 3 janvier"}


def test_semaine_avec_fermeture_commencant_apres_le_service_du_lundi(api):
    api("2026-12-29", periodes=[FERMETURE])
    semaine = trefle.scrape_semaine()
    assert semaine["LUNDI"]["plat"] == MENU[0]
    assert [semaine[j]["statut"] for j in trefle.DAY_NAMES[1:5]] == ["Fermé jusqu'au 3 janvier"] * 4


def test_textes_sans_plat(api):
    api("2026-12-23")
    assert trefle.scrape()["statut"] == "Pas de plat du jour, carte uniquement"
    api("2026-12-24")
    assert trefle.scrape()["statut"] == "Fermé"
    api("2026-12-18")
    assert trefle.scrape()["plat"] == "Poulet fermier"


def test_jour_absent_du_menu_ne_prend_pas_le_plat_d_un_autre_jour(api):
    api("2026-12-22", menu=MENU[:1])
    assert trefle.scrape() is None


def test_periode_illisible_ignoree(api):
    api("2026-12-22", periodes=[{"from": "", "to": None}, {}])
    assert trefle.scrape()["plat"] == MENU[1]


def test_statut_publie_sans_echec_ni_repair(api, monkeypatch, tmp_path):
    api("2026-12-29", periodes=[FERMETURE])
    monkeypatch.setattr(run_state, "OUTPUT_DIR", tmp_path)
    monkeypatch.setattr(main.repair_team, "repair", lambda f: pytest.fail(f"repair lancée : {f}"))
    state = run_state.load(date(2026, 12, 29), "jour")

    async def rien():
        return {"restaurant": "x", "plat": None, "statut": "Fermé"}

    async def go():
        loop = asyncio.get_event_loop()
        fns = {l: (lambda loop: rien()) for l in run_state.SCRAPER_LABELS}
        fns["bistrot_trefle"] = main._SCRAPE_FNS["bistrot_trefle"]
        monkeypatch.setattr(main, "_SCRAPE_FNS", fns)
        await main._step_scrape_jour(state, loop)
        return await main._step_eval(state, loop)

    output = asyncio.run(go())
    assert run_state.core_ok(state) == run_state.CORE_LABELS
    assert output["plats"] == []
    assert output["statuts"]["Le Bistrot Trèfle"] == "Fermé jusqu'au 3 janvier"


def test_jours_futurs_publies_avec_leur_statut(api, monkeypatch, tmp_path):
    api("2026-12-29", periodes=[FERMETURE])
    monkeypatch.setattr(run_state, "OUTPUT_DIR", tmp_path)
    monkeypatch.setattr(main.diet_agent, "evaluate_semaine", lambda jours: pytest.fail("rien à évaluer"))
    publies = []
    monkeypatch.setattr(main, "publish_pdj", publies.append)

    async def pas_de_truck():
        return None
    monkeypatch.setattr(main.truck_muche, "scrape_semaine", pas_de_truck)
    state = run_state.load(date(2026, 12, 29), "jour")

    async def go():
        await main._step_futurs(state, asyncio.get_event_loop())
    asyncio.run(go())
    jeudi = next(p for p in publies if p["date"] == "2026-12-31")
    assert jeudi["statuts"] == {"Le Bistrot Trèfle": "Fermé jusqu'au 3 janvier"}
    assert [p["restaurant"] for p in jeudi["plats"]] == ["La Pause Gourmande"]


def test_message_semaine_affiche_le_statut(api):
    api("2026-12-29", periodes=[FERMETURE])
    recap = messages._generer_recap_semaine(date(2026, 12, 28), trefle.scrape_semaine(), None)
    assert "**Mardi 29 décembre** — _Fermé jusqu'au 3 janvier_" in recap
    assert "None" not in recap
