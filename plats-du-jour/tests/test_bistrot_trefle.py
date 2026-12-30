import sys
from datetime import date
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scrapers import bistrot_trefle as trefle

ANCIEN = ["Basse côte rôtie.", "Burger de poulet. Potatoes et gratin de blettes.", "Lotte", "Navarin", "Dinde"]
NOUVEAU = ["Pastilla", "Wok de bœuf", "Ravioles", "Sole", "Encornets"]


@pytest.fixture
def api(monkeypatch, tmp_path):
    """Pilote la date du jour, le menu renvoyé par l'API et les PDJ déjà publiés."""
    etat = {"publies": {}}

    class FausseDate(date):
        @classmethod
        def today(cls):
            return etat["today"]

    def outlet():
        produits = []
        for jour, plat in zip(trefle.DAY_NAMES, etat["menu"]):
            for nom, prix in ((f"PLAT DU JOUR - {jour}", 11.9), (f"PLAT DU JOUR + DESSERT - {jour}", 14.9)):
                produits.append({"name": nom, "description": plat, "price": prix,
                                 "section": {"id": trefle.SECTION_ID}})
        return {"products": produits}

    monkeypatch.setattr(trefle, "date", FausseDate)
    monkeypatch.setattr(trefle, "_fetch_outlet_data", outlet)
    monkeypatch.setattr(trefle, "fetch_pdj", lambda d: etat["publies"].get(d))
    monkeypatch.setattr(trefle, "SEMAINES_FILE", tmp_path / "trefle_semaines.json")

    def regler(jour, menu):
        etat["today"], etat["menu"] = FausseDate.fromisoformat(jour), menu
    regler.publies = etat["publies"]
    return regler


def test_menu_non_mis_a_jour_n_est_pas_publie(api):
    api("2026-12-22", ANCIEN)
    assert trefle.scrape()["plat"] == ANCIEN[1]
    api("2026-12-29", ANCIEN)
    assert trefle.scrape() is None
    assert trefle.scrape_semaine() is None
    # Toujours figé la semaine d'après
    api("2027-01-05", ANCIEN)
    assert trefle.scrape() is None


def test_mise_a_jour_dans_la_matinee_est_reprise(api):
    api("2026-12-21", ANCIEN)
    trefle.scrape()
    api("2026-12-28", ANCIEN)
    assert trefle.scrape() is None
    api("2026-12-28", NOUVEAU)
    assert trefle.scrape()["plat"] == "Pastilla"
    assert len(trefle.scrape_semaine()) == 5


def test_mise_a_jour_partielle_ne_garde_que_les_nouveaux_plats(api):
    api("2026-12-21", ANCIEN)
    trefle.scrape()
    api("2026-12-28", ANCIEN[:2] + NOUVEAU[2:])
    assert list(trefle.scrape_semaine()) == ["MERCREDI", "JEUDI", "VENDREDI"]


def test_menu_suivant_en_ligne_des_le_vendredi(api):
    api("2026-12-14", ANCIEN)
    trefle.scrape()
    api("2026-12-18", NOUVEAU)
    trefle.scrape()
    api("2026-12-21", NOUVEAU)
    assert trefle.scrape()["plat"] == "Pastilla"


def test_sans_historique_local_compare_aux_plats_publies(api):
    api.publies["2026-12-22"] = {"plats": [{"restaurant": "Le Bistrot Trèfle", "plat": ANCIEN[1]}]}
    api("2026-12-29", ANCIEN)
    assert trefle.scrape() is None
    assert "MARDI" not in trefle.scrape_semaine()


def test_sans_aucun_historique_publie_normalement(api):
    api("2026-12-29", ANCIEN)
    assert trefle.scrape()["plat"] == ANCIEN[1]
