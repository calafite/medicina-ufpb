# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.3.5"]
# ///
# author: Walter Linhares
# created: 2026-12-24
# modified: 2026-12-24
"""train the ENEM average model from the official INEP result tables.

extract reads one result table from standard input and keeps only four hit
counts, the objective total, and the essay grade per eligible exam. fit tests
the model on every year it did not see, then writes the small coefficient file
used by the site. no identifier is kept.

usage: uv run tools/train_enem_model.py extract rows-2024.bin < results.csv
       uv run tools/train_enem_model.py fit model.json 2023=rows-2023.bin ...
"""

import json
import struct
import sys
from operator import eq
from pathlib import Path
from typing import NamedTuple

import numpy

AREAS = ("LC", "CH", "CN", "MT")
MAX_HITS = 45
ROW = struct.Struct("<4B2H")
ROW_TYPE = numpy.dtype([("hits", "u1", 4), ("objective", "<u2"), ("essay", "<u2")])
KNOTS = (0, 5, 10, 15, 20, 25, 30, 35, 40, 45)
INTERVAL = (0.1, 0.9)
OBJECTIVE_EDGES = (360, 400, 440, 480, 520, 560, 600)
AVERAGE_EDGES = (450, 500, 550, 600, 650, 700, 750)


class Sample(NamedTuple):
    """hold one exam year with targets measured in points of the average."""

    hits: numpy.ndarray
    objective: numpy.ndarray
    average: numpy.ndarray


class Model(NamedTuple):
    """hold one intercept and one score table per area."""

    intercept: float
    tables: numpy.ndarray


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
    grades are stored in tenths of a point, which fits two bytes.
    """
    if any(row[columns[f"TP_PRESENCA_{area}"]] != "1" for area in AREAS):
        return None
    if row[columns["TP_STATUS_REDACAO"]] != "1":
        return None
    grades = [row[columns[f"NU_NOTA_{area}"]] for area in (*AREAS, "REDACAO")]
    if not all(grades):
        return None
    hits = [count_hits(row, columns, area) for area in AREAS]
    values = [float(grade) for grade in grades]
    if None in hits or min(values) <= 0:
        return None
    return ROW.pack(*hits, round(sum(values[:4]) * 10), round(values[4] * 10))


def extract(output: Path) -> None:
    """stream one result table from standard input into compact rows."""
    total = kept = 0
    lines = (line.decode("latin-1").rstrip("\r\n") for line in sys.stdin.buffer)
    columns = {name: index for index, name in enumerate(next(lines).split(";"))}
    with output.open("wb") as sink:
        for line in lines:
            total += 1
            packed = parse_row(line.split(";"), columns)
            if packed is not None:
                kept += 1
                sink.write(packed)
    print(f"{output.name}: {total} rows, {kept} eligible")


def load(path: Path) -> Sample:
    """read compact rows and express both targets on the scale of the average."""
    rows = numpy.fromfile(path, dtype=ROW_TYPE)
    objective = rows["objective"] / 50
    return Sample(rows["hits"], objective, objective + rows["essay"] / 50)


def group(hits: numpy.ndarray, target: numpy.ndarray) -> tuple[numpy.ndarray, ...]:
    """collapse identical hit vectors into weights and mean targets."""
    codes = hits.astype(numpy.int64) @ numpy.array([46**3, 46**2, 46, 1])
    unique, inverse = numpy.unique(codes, return_inverse=True)
    weights = numpy.bincount(inverse).astype(float)
    means = numpy.bincount(inverse, target) / weights
    digits = [unique // 46**power % 46 for power in (3, 2, 1, 0)]
    return numpy.stack(digits, 1), weights, means


def design(hits: numpy.ndarray) -> numpy.ndarray:
    """build an intercept and one piecewise linear basis per area."""
    basis = numpy.eye(len(KNOTS))[1:]
    table = numpy.stack([numpy.interp(numpy.arange(46), KNOTS, row) for row in basis], 1)
    parts = [table[hits[:, area]] for area in range(4)]
    return numpy.concatenate([numpy.ones((len(hits), 1)), *parts], 1)


def fit_model(samples: list[tuple[numpy.ndarray, numpy.ndarray]]) -> Model:
    """fit least squares with equal weight per year.

    a light ridge keeps sparse knots stable. tables are forced nondecreasing so
    one more correct answer can never lower the estimate.
    """
    size = 1 + 4 * (len(KNOTS) - 1)
    normal, moment = numpy.zeros((size, size)), numpy.zeros(size)
    for hits, target in samples:
        vectors, weights, means = group(hits, target)
        basis = design(vectors)
        share = weights / weights.sum()
        normal += basis.T @ (basis * share[:, None])
        moment += basis.T @ (share * means)
    penalty = numpy.eye(size) * 1e-7
    penalty[0, 0] = 0
    solution = numpy.linalg.solve(normal + penalty, moment)
    knots = numpy.pad(solution[1:].reshape(4, -1), ((0, 0), (1, 0)))
    tables = numpy.stack([numpy.interp(numpy.arange(46), KNOTS, row) for row in knots])
    return Model(float(solution[0]), numpy.maximum.accumulate(tables, 1))


def predict(model: Model, hits: numpy.ndarray) -> numpy.ndarray:
    """add the four table values selected by each hit vector."""
    return model.intercept + sum(model.tables[area][hits[:, area]] for area in range(4))


def fit_bands(
    samples: list[tuple[numpy.ndarray, numpy.ndarray]], edges: tuple[int, ...]
) -> numpy.ndarray:
    """measure errors on years each partial model did not see, by score band.

    this puts the difference between exam editions inside the range.
    """
    predicted, residuals = [], []
    for index, (hits, target) in enumerate(samples):
        model = fit_model(samples[:index] + samples[index + 1 :])
        predicted.append(predict(model, hits))
        residuals.append(target - predicted[-1])
    bands = numpy.digitize(numpy.concatenate(predicted), edges)
    errors = numpy.concatenate(residuals)
    return numpy.stack(
        [numpy.quantile(errors[bands == band], INTERVAL) for band in range(len(edges) + 1)]
    )


def summarize(residuals: numpy.ndarray, covered: numpy.ndarray) -> dict[str, float]:
    """report error, bias, and range coverage for one group of exams."""
    return {
        "rows": len(residuals),
        "mae": round(float(numpy.abs(residuals).mean()), 2),
        "bias": round(float(residuals.mean()), 2),
        "coverage": round(float(covered.mean()), 4),
    }


def validate(samples: dict[str, Sample], field: str, edges: tuple[int, ...]) -> dict[str, object]:
    """test each year with a model and ranges built only from the others."""
    report = {}
    for year, held in samples.items():
        rest = [
            (sample.hits, getattr(sample, field))
            for name, sample in samples.items()
            if name != year
        ]
        predicted = predict(fit_model(rest), held.hits)
        residuals = getattr(held, field) - predicted
        limits = fit_bands(rest, edges)[numpy.digitize(predicted, edges)]
        covered = (residuals >= limits[:, 0]) & (residuals <= limits[:, 1])
        essay = held.average - held.objective if field == "objective" else 0
        report[year] = {"all": summarize(residuals, covered)}
        for floor in (700, 750):
            strong = predicted + essay >= floor
            report[year][f"from{floor}"] = summarize(residuals[strong], covered[strong])
    return report


def export(samples: dict[str, Sample], field: str, edges: tuple[int, ...]) -> dict[str, object]:
    """fit on every year and express the coefficients in hundredths."""
    pairs = [(sample.hits, getattr(sample, field)) for sample in samples.values()]
    model = fit_model(pairs)
    return {
        "interceptHundredths": round(model.intercept * 100),
        "tablesHundredths": numpy.rint(model.tables * 100).astype(int).tolist(),
        "bandEdgesHundredths": [edge * 100 for edge in edges],
        "residualsHundredths": numpy.rint(fit_bands(pairs, edges) * 100).astype(int).tolist(),
        "validation": validate(samples, field, edges),
    }


def fit(output: Path, sources: list[str]) -> None:
    """write one model for a known essay and one for an unknown essay."""
    samples = {
        year: load(Path(path)) for year, path in (source.split("=", 1) for source in sources)
    }
    artifact = {
        "version": f"inep-{min(samples)}-{max(samples)}-v2",
        "areas": ["linguagens", "humanas", "natureza", "matematica"],
        "rows": {year: len(sample.hits) for year, sample in samples.items()},
        "withEssay": export(samples, "objective", OBJECTIVE_EDGES),
        "withoutEssay": export(samples, "average", AVERAGE_EDGES),
    }
    output.write_text(json.dumps(artifact, indent="\t") + "\n")
    for name in ("withEssay", "withoutEssay"):
        print(name)
        for year, groups in artifact[name]["validation"].items():
            print(" ", year, groups)


def main(arguments: list[str]) -> None:
    """dispatch the extract or fit step from command line arguments."""
    match arguments:
        case ["extract", output]:
            extract(Path(output))
        case ["fit", output, first, second, third, *others]:
            fit(Path(output), [first, second, third, *others])
        case _:
            raise SystemExit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
