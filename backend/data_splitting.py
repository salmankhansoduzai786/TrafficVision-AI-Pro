"""Stage 5 — reproducible stratified train/test split."""
from sklearn.model_selection import train_test_split
from .data_loading import FEATURES, TARGET

def split_data(df):
    return train_test_split(df[FEATURES], df[TARGET], test_size=.2, random_state=37, stratify=df[TARGET])
