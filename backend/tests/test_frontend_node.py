"""deploy/install.sh bouwt de frontend met de Node.js van de distributie, en Debian 12 heeft Node.js 18.

Een bouwtool die een nieuwere Node.js vraagt (Vite 7 en later: 20.19 of hoger) breekt daar elke installatie en elke
update: `npm ci` waarschuwt alleen, `npm run build` stopt met een fout. De gewone CI-job bouwt met Node.js 22 en blijft
dan groen. Daarom: een eigen CI-job die bouwt zoals install.sh op Debian 12, en hier dezelfde controle op de versies in
de lock, zodat het ook zonder CI meteen opvalt."""

import json
import re
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).parents[2]
# nodejs in Debian 12 (bookworm), de oudste distributie waarop install.sh getest is.
DEBIAN12 = (18, 20, 4)


def _versie(tekst: str) -> tuple[int, int, int]:
    """'20.19' -> (20, 19, 0)."""
    delen = [int(x) for x in tekst.split(".")]
    return tuple(delen + [0] * (3 - len(delen)))  # type: ignore[return-value]


def past(bereik: str, node: tuple[int, int, int]) -> bool:
    """Valt deze Node.js binnen een `engines.node` van npm? Alleen de vormen die in de lock voorkomen: ^a.b.c, >=a.b.c en
    alternatieven met ||. Een andere vorm is een fout, zodat deze test nooit stil slaagt op iets wat hij niet begrijpt."""
    for keuze in bereik.split("||"):
        m = re.fullmatch(r"\s*(\^|>=)\s*(\d+(?:\.\d+){0,2})\s*", keuze)
        if not m:
            raise ValueError(f"onbekende vorm in engines.node: {keuze.strip()!r}")
        vanaf = _versie(m.group(2))
        if node >= vanaf and (m.group(1) == ">=" or node[0] == vanaf[0]):
            return True
    return False


def test_past_begrijpt_de_vormen_van_npm():
    assert past("^18.0.0 || ^20.0.0 || >=22.0.0", DEBIAN12)
    assert past(">= 18.0.0", DEBIAN12) and past(">=18", DEBIAN12)
    # Vite 8 en de Svelte-plugin die erbij hoort.
    assert not past("^20.19.0 || >=22.12.0", DEBIAN12)
    assert not past("^20.19 || ^22.12 || >=24", DEBIAN12)
    assert past("^20.19.0 || >=22.12.0", (20, 19, 2)) and not past("^20.19.0 || >=22.12.0", (20, 18, 9))
    assert past("^20.19.0 || >=22.12.0", (24, 0, 0)) and not past("^20.19 || ^22.12 || >=24", (23, 5, 0))
    with pytest.raises(ValueError, match="onbekende vorm"):
        past("18.x", DEBIAN12)


def test_install_bouwt_met_de_node_van_de_distributie():
    """Zolang dit zo is, geldt de grens hieronder. Brengt install.sh ooit zijn eigen Node.js mee, pas dan deze test, de
    CI-job frontend-debian12 en de uitzondering in .github/dependabot.yml samen aan."""
    install = (ROOT / "deploy" / "install.sh").read_text(encoding="utf-8")
    assert re.search(r"apt-get install .*\bnodejs npm\b", install)
    assert "nodesource" not in install.lower()
    assert "bookworm|trixie) ;;" in install


def test_bouwtools_draaien_op_de_node_van_debian_12():
    lock = json.loads((ROOT / "frontend" / "package-lock.json").read_text(encoding="utf-8"))["packages"]
    eigen = lock[""]
    te_oud = {}
    for naam in sorted({**eigen.get("dependencies", {}), **eigen.get("devDependencies", {})}):
        pakket = lock[f"node_modules/{naam}"]
        bereik = pakket.get("engines", {}).get("node")
        if bereik and not past(bereik, DEBIAN12):
            te_oud[f"{naam} {pakket['version']}"] = bereik
    assert not te_oud, (f"deze pakketten draaien niet op Node.js {'.'.join(map(str, DEBIAN12))} van Debian 12, waarmee "
                        f"deploy/install.sh de frontend bouwt: {te_oud}")


def test_ci_bouwt_zoals_install_op_debian_12():
    ci = yaml.safe_load((ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8"))
    job = ci["jobs"]["frontend-debian12"]
    node = next(s["with"]["node-version"] for s in job["steps"] if "setup-node" in s.get("uses", ""))
    assert _versie(node) == DEBIAN12
    # Dezelfde commando's als install.sh, zodat de job faalt waar een installatie zou falen.
    install = " ".join((ROOT / "deploy" / "install.sh").read_text(encoding="utf-8").replace("\\\n", " ").split())
    for stap in [s["run"] for s in job["steps"] if "run" in s]:
        assert stap in install, stap
    assert len([s for s in job["steps"] if "run" in s]) == 2
    # Dependabot stelt de sprong die dit breekt niet meer voor.
    bot = yaml.safe_load((ROOT / ".github" / "dependabot.yml").read_text(encoding="utf-8"))
    front = next(u for u in bot["updates"] if u["package-ecosystem"] == "npm" and u["directory"] == "/frontend")
    geen_major = {i["dependency-name"] for i in front["ignore"] if "version-update:semver-major" in i["update-types"]}
    assert {"vite", "@sveltejs/vite-plugin-svelte"} <= geen_major
