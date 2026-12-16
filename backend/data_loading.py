"""Stage 2 — read local CSV with schema validation."""
import pandas as pd
from .data_gathering import DATA_PATH

FEATURES = ["city","hour","day","weather","cars","bikes","buses","trucks","capacity","incident","speed"]
TARGET = "congestion"

def load_data(path=DATA_PATH):
    df = pd.read_csv(path)
    missing = set(FEATURES+[TARGET]) - set(df.columns)
    if missing:
        raise ValueError(f"Missing dataset columns: {sorted(missing)}")
    return df
