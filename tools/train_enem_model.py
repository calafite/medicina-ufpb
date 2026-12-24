# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.3.5"]
# ///
# author: Walter Linhares
# created: 2026-12-24
# modified: 2026-12-24
"""train the ENEM average model from the official INEP result archives.

extract streams one archive with a single thread and keeps only four hit counts
and one average per eligible row. fit validates across years and writes the
small coefficient file used by the site. no identifier leaves the archive.

usage: uv run tools/train_enem_model.py extract 2024 archive.zip rows-2024.bin
       uv run tools/train_enem_model.py fit rows-2024.bin rows-2025.bin model.json
"""

import json
import struct
import subprocess
import sys
from operator import eq
from pathlib import Path

import numpy

AREAS = ("LC", "CH", "CN", "MT")
MAX_HITS = 45
ROW = struct.Struct("<4BH")
ROW_TYPE = numpy.dtype([("hits", "u1", 4), ("average", "<u2")])
KNOTS = (0, 5, 10, 15, 20, 25, 30, 35, 40, 45)
BAND_EDGES = (0, 450, 500, 550, 600, 650, 700, 750, 1000)
INTERVAL = (0.1, 0.9)


def count_hits(row: list[str], columns: dict[str, int], area: str) -> int | None:
    """count answers matching the key published in the same row.

    annulled items carry a key no answer can match, so they never count.
    language rows hold both foreign language keys before the shared items.
    returns none when the key or the answers are missing or misshapen.
    """
    answers = row[columns[f"TX_RESPOSTAS_{area}"]]
    key = row[columns[f"TX_GABARITO_{area}"]]
    if area == "LC" and len(key) == 50:
        language = row[columns["TP_LINGUA"]]
        if language not in ("0", "1"):
            return None
        start = 5 * int(language)
        key = key[start : start + 5] + key[10:]
        if len(answers) == 50:
            answers = answers[start : start + 5] + answers[10:]
    if len(key) != MAX_HITS or len(answers) != MAX_HITS:
        return None
    return sum(map(eq, answers, key))


def parse_row(row: list[str], columns: dict[str, int]) -> bytes | None:
    """pack one complete valid exam, or return none when it is not eligible.

    eligibility needs presence in all areas, a valid essay, and five grades.
    the average is stored in tenths of a point, which fits two bytes.
    """
    if any(row[columns[f"TP_PRESENCA_{area}"]] != "1" for area in AREAS):
        return None
    if row[columns["TP_STATUS_REDACAO"]] != "1":
        return None
    grades = [row[columns[f"NU_NOTA_{area}"]] for area in (*AREAS, "REDACAO")]
    if not all(grades):
        return None
    hits = [count_hits(row, columns, area) for area in AREAS]
    if None in hits:
        return None
    values = [float(grade) for grade in grades]
    if min(values) <= 0:
        return None
    return ROW.pack(*hits, round(sum(values) * 2))


def extract(year: str, archive: Path, output: Path) -> None:
    """stream one result table out of its archive into compact rows."""
    member = f"microdados_enem_{year}/DADOS/RESULTADOS_{year}.csv"
    command = ["7z", "e", "-so", "-mmt=1", str(archive), member]
    total = kept = 0
    with (
        subprocess.Popen(
            command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL
        ) as source,
        output.open("wb") as sink,
    ):
        assert source.stdout is not None
        lines = (line.decode("latin-1").rstrip("\r\n") for line in source.stdout)
        columns = {name: index for index, name in enumerate(next(lines).split(";"))}
        for line in lines:
            total += 1
            packed = parse_row(line.split(";"), columns)
            if packed is not None:
                kept += 1
                sink.write(packed)
    if source.returncode != 0:
        raise RuntimeError(f"archive reader failed with {source.returncode}")
    print(f"{year}: {total} rows, {kept} eligible")


def load(path: Path) -> tuple[numpy.ndarray, numpy.ndarray]:
    """read compact rows as hit counts and averages in points."""
    rows = numpy.fromfile(path, dtype=ROW_TYPE)
    return rows["hits"], rows["average"] / 10


def group(hits: numpy.ndarray, averages: numpy.ndarray) -> tuple[numpy.ndarray, ...]:
    """collapse identical hit vectors into weights and mean averages."""
    codes = hits.astype(numpy.int64) @ numpy.array([46**3, 46**2, 46, 1])
    unique, inverse = numpy.unique(codes, return_inverse=True)
    weights = numpy.bincount(inverse).astype(float)
    means = numpy.bincount(inverse, averages) / weights
    vectors = numpy.stack(
        [unique // 46**3, unique // 46**2 % 46, unique // 46 % 46, unique % 46], 1
    )
    return vectors, weights, means


def design(hits: numpy.ndarray) -> numpy.ndarray:
    """build an intercept and one piecewise linear basis per area."""
    columns = [numpy.ones(len(hits))]
    identity = numpy.eye(len(KNOTS))
    for area in range(4):
        table = numpy.stack(
            [numpy.interp(numpy.arange(46), KNOTS, basis) for basis in identity[1:]], 1
        )
        columns.extend(table[hits[:, area]].T)
    return numpy.stack(columns, 1)


def fit_tables(
    samples: list[tuple[numpy.ndarray, numpy.ndarray]],
) -> tuple[float, numpy.ndarray]:
    """fit least squares with equal year weight and return score tables.

    a light ridge keeps sparse knots stable. tables are forced nondecreasing so
    one more correct answer can never lower the estimate.
    """
    normal = 0.0
    target = 0.0
    for hits, averages in samples:
        vectors, weights, means = group(hits, averages)
        basis = design(vectors)
        share = weights / weights.sum()
        normal = normal + basis.T @ (basis * share[:, None])
        target = target + basis.T @ (share * means)
    penalty = numpy.eye(len(normal)) * 1e-7
    penalty[0, 0] = 0
    solution = numpy.linalg.solve(normal + penalty, target)
    tables = numpy.zeros((4, 46))
    for area in range(4):
        start = 1 + area * (len(KNOTS) - 1)
        knots = numpy.concatenate([[0], solution[start : start + len(KNOTS) - 1]])
        tables[area] = numpy.interp(numpy.arange(46), KNOTS, knots)
    return float(solution[0]), numpy.maximum.accumulate(tables, 1)


def predict(model: tuple[float, numpy.ndarray], hits: numpy.ndarray) -> numpy.ndarray:
    """add the four table values selected by each hit vector."""
    intercept, tables = model
    return intercept + sum(tables[area][hits[:, area]] for area in range(4))


def residual_bands(
    predicted: numpy.ndarray, actual: numpy.ndarray
) -> list[tuple[float, float]]:
    """measure the central residual range inside each predicted score band."""
    bands = numpy.digitize(predicted, BAND_EDGES[1:-1])
    residuals = actual - predicted
    return [
        tuple(
            float(value) for value in numpy.quantile(residuals[bands == band], INTERVAL)
        )
        for band in range(len(BAND_EDGES) - 1)
    ]


def evaluate(
    model: tuple[float, numpy.ndarray],
    bands: list[tuple[float, float]],
    hits: numpy.ndarray,
    actual: numpy.ndarray,
) -> dict[str, object]:
    """score one model and its interval on rows it never saw."""
    predicted = predict(model, hits)
    residuals = actual - predicted
    index = numpy.digitize(predicted, BAND_EDGES[1:-1])
    limits = numpy.array(bands)[index]
    covered = (residuals >= limits[:, 0]) & (residuals <= limits[:, 1])

    def summary(mask: numpy.ndarray) -> dict[str, float]:
        """report error, bias, and coverage for selected rows."""
        return {
            "rows": int(mask.sum()),
            "mae": round(float(numpy.abs(residuals[mask]).mean()), 2),
            "bias": round(float(residuals[mask].mean()), 2),
            "coverage": round(float(covered[mask].mean()), 4),
        }

    return {
        "all": summary(numpy.ones(len(actual), bool)),
        "predicted_700_plus": summary(predicted >= 700),
        "baseline_mae": round(float(numpy.abs(actual - actual.mean()).mean()), 2),
        "r2": round(float(1 - (residuals**2).mean() / actual.var()), 4),
    }


def fit(first: Path, second: Path, output: Path) -> None:
    """validate 2024 on 2025, then write a two-year model.

    the shipped interval uses residuals from each year scored by the model of
    the other year, so it includes the shift between exam editions.
    """
    train, holdout = load(first), load(second)
    forward, backward = fit_tables([train]), fit_tables([holdout])
    in_sample = residual_bands(predict(forward, train[0]), train[1])
    metrics = evaluate(forward, in_sample, *holdout)
    crossed = residual_bands(
        numpy.concatenate([predict(forward, holdout[0]), predict(backward, train[0])]),
        numpy.concatenate([holdout[1], train[1]]),
    )
    intercept, tables = fit_tables([train, holdout])
    artifact = {
        "version": "inep-2024-2025-v1",
        "areas": ["linguagens", "humanas", "natureza", "matematica"],
        "rows": {"2024": len(train[1]), "2025": len(holdout[1])},
        "validation": {"train": 2024, "holdout": 2025, **metrics},
        "interceptHundredths": round(intercept * 100),
        "tablesHundredths": [
            [round(value * 100) for value in row] for row in tables.tolist()
        ],
        "bandEdgesHundredths": [edge * 100 for edge in BAND_EDGES[1:-1]],
        "residualsHundredths": [
            [round(value * 100) for value in band] for band in crossed
        ],
    }
    output.write_text(json.dumps(artifact, indent="\t") + "\n")
    print(json.dumps(artifact["validation"], indent=2))
    print("residual bands", artifact["residualsHundredths"])


def main(arguments: list[str]) -> None:
    """dispatch the extract or fit step from command line arguments."""
    match arguments:
        case ["extract", year, archive, output]:
            extract(year, Path(archive), Path(output))
        case ["fit", first, second, output]:
            fit(Path(first), Path(second), Path(output))
        case _:
            raise SystemExit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
