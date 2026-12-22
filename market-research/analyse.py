#!/usr/bin/env python3
"""
Analyse des réponses du sondage ALEX (export Google Forms en CSV).

Usage :
    python analyse.py data/reponses.csv [rapport.md]

Aucune dépendance externe (stdlib uniquement).
Les en-têtes de colonnes du CSV sont les textes des questions (tel qu'exportés
par Google Forms : "Horodatage", puis une colonne par question, une colonne par
option pour les questions multi-réponses).
"""

import csv
import sys
from collections import Counter
from pathlib import Path

# (id, sous-chaîne distinctive de l'en-tête de colonne, type)
# type : "single" = une valeur par ligne | "multi" = une colonne par option |
#        "scale"  = numérique 1..5
QUESTIONS = [
    ("Q1", "tranche d'âge", "single"),
    ("Q2", "vos proches", "single"),
    ("Q3", "liens avec les autres", "single"),
    ("Q4", "isolé", "single"),
    ("Q5", "rencontrer quelqu'un", "single"),
    ("Q6", "quelles activités", "multi"),
    ("Q7", "activités en groupe", "multi"),
    ("Q8", "payer pour ce temps", "single"),
    ("Q9", "tarif horaire", "single"),
    ("Q10", "être payé", "single"),
    ("Q11", "rassurerait", "multi"),
    ("Q12", "en personne", "single"),
    ("Q13", "confiez-vous", "scale"),
]


def load_rows(path: Path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        headers = reader.fieldnames or []
        rows = list(reader)
    return headers, rows


def find_columns(headers, q_id, needle):
    """Retourne les colonnes dont l'en-tête contient la question (insensible à la casse)."""
    return [h for h in headers if needle.lower() in h.lower()]


def analyse_single(rows, cols):
    """Distribution d'une question à choix unique."""
    if not cols:
        return None
    col = cols[0]
    counter = Counter((row.get(col) or "").strip() for row in rows)
    counter.pop("", None)
    return counter


def analyse_multi(rows, cols):
    """Pour chaque option (une colonne par option dans l'export Google Forms)."""
    result = {}
    for col in cols:
        # Le nom de l'option est souvent dans l'en-tête : "Question (Option A)"
        option = col
        count = sum(1 for row in rows if (row.get(col) or "").strip())
        if count:
            result[option] = count
    return result or None


def analyse_scale(rows, cols):
    """Échelle 1..5 : moyenne + distribution."""
    if not cols:
        return None
    col = cols[0]
    values = []
    for row in rows:
        raw = (row.get(col) or "").strip()
        if raw.isdigit():
            values.append(int(raw))
    if not values:
        return None
    return {
        "moyenne": round(sum(values) / len(values), 2),
        "distribution": Counter(values),
        "n": len(values),
    }


def pct(n, total):
    return f"{100 * n / total:.1f} %" if total else "—"


def fmt_counter(counter, total, title):
    lines = [f"### {title}", "", "| Réponse | Nombre | % |", "|---|---:|---:|"]
    for value, count in counter.most_common():
        lines.append(f"| {value or '(vide)'} | {count} | {pct(count, total)} |")
    return "\n".join(lines)


def cross_tab(rows, headers, col_a, col_b):
    """Croisement : pour chaque valeur de col_a, distribution de col_b."""
    if col_a not in headers or col_b not in headers:
        return None
    groups = {}
    for row in rows:
        a = (row.get(col_a) or "").strip()
        b = (row.get(col_b) or "").strip()
        if a and b:
            groups.setdefault(a, Counter())[b] += 1
    if not groups:
        return None
    lines = [f"### Croisement : {col_a} × {col_b}", ""]
    all_b = sorted({b for c in groups.values() for b in c})
    lines.append("| " + col_a + " | " + " | ".join(all_b) + " | Total |")
    lines.append("|---" * (len(all_b) + 2) + "|")
    for a in sorted(groups):
        counts = groups[a]
        total = sum(counts.values())
        lines.append(
            "| " + a + " | " + " | ".join(str(counts.get(b, 0)) for b in all_b) + f" | {total} |"
        )
    return "\n".join(lines)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    csv_path = Path(sys.argv[1])
    report_path = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("rapport.md")

    if not csv_path.exists():
        print(f"Erreur : fichier introuvable : {csv_path}")
        sys.exit(1)

    headers, rows = load_rows(csv_path)
    total = len(rows)
    print(f"{total} réponses chargées depuis {csv_path}")

    if total == 0:
        print("Aucune réponse à analyser.")
        sys.exit(1)

    sections = []
    sections.append(f"# Rapport d'enquête — ALEX\n\nGénéré par `analyse.py`.\n\n**{total} réponses** analysées.\n")

    resolved = {}
    for q_id, needle, qtype in QUESTIONS:
        cols = find_columns(headers, q_id, needle)
        if not cols:
            print(f"⚠️  {q_id} : aucune colonne trouvée pour « {needle} » — vérifier l'export CSV")
            continue
        resolved[q_id] = (cols, qtype)

        title = f"{q_id} — {needle}"
        if qtype == "single":
            counter = analyse_single(rows, cols)
            if counter:
                sections.append(fmt_counter(counter, total, title))
        elif qtype == "multi":
            multi = analyse_multi(rows, cols)
            if multi:
                lines = [f"### {title}", "", "| Option | Nombre | % des répondants |", "|---|---:|---:|"]
                for option, count in sorted(multi.items(), key=lambda kv: -kv[1]):
                    lines.append(f"| {option} | {count} | {pct(count, total)} |")
                sections.append("\n".join(lines))
        elif qtype == "scale":
            scale = analyse_scale(rows, cols)
            if scale:
                lines = [
                    f"### {title}",
                    "",
                    f"**Moyenne : {scale['moyenne']} / 5** (n = {scale['n']})",
                    "",
                    "| Valeur | Nombre |",
                    "|---|---:|",
                ]
                for value in sorted(scale["distribution"]):
                    lines.append(f"| {value} | {scale['distribution'][value]} |")
                sections.append("\n".join(lines))

    # Croisements clés pour les décisions produit
    # Q2 (nombre de proches) × Q5 (ouverture à rencontrer un inconnu) :
    #   ceux qui manquent de lien sont-ils plus ouverts ?
    # Q4 (isolement) × Q8 (payer pour du temps) :
    #   les personnes isolées sont-elles plus ouvertes pour payer ?
    q2_cols, _ = resolved.get("Q2", ([], None))
    q5_cols, _ = resolved.get("Q5", ([], None))
    q4_cols, _ = resolved.get("Q4", ([], None))
    q8_cols, _ = resolved.get("Q8", ([], None))

    if q2_cols and q5_cols:
        tab = cross_tab(rows, headers, q2_cols[0], q5_cols[0])
        if tab:
            sections.append(tab)
    if q4_cols and q8_cols:
        tab = cross_tab(rows, headers, q4_cols[0], q8_cols[0])
        if tab:
            sections.append(tab)

    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text("\n\n".join(sections), encoding="utf-8")
    print(f"Rapport écrit : {report_path}")

    # Résumé console des décisions clés
    print("\n--- Résumé pour les décisions produit ---")
    for q_id, needle in [("Q4", "isolé"), ("Q5", "rencontrer quelqu'un"), ("Q8", "payer pour ce temps"),
                         ("Q9", "tarif horaire"), ("Q10", "être payé")]:
        entry = resolved.get(q_id)
        if not entry:
            continue
        cols, qtype = entry
        counter = analyse_single(rows, cols) if qtype == "single" else None
        if counter:
            top = counter.most_common(1)[0]
            print(f"{q_id} ({needle}) : majorité = « {top[0]} » ({pct(top[1], total)})")


if __name__ == "__main__":
    main()
