"""Orchestrates all seven required stages in their correct order."""
from functools import lru_cache
from .data_gathering import gather_data, DATA_PATH
from .data_loading import load_data
from .data_analysis import analyze_data
from .data_preprocessing import clean_data
from .data_splitting import split_data
from .model_training import train_models
from .model_evaluation import evaluate_models

@lru_cache(maxsize=1)
def run_pipeline():
    if not DATA_PATH.exists():
        gather_data()
    raw = load_data()
    eda = analyze_data(raw)
    clean = clean_data(raw)
    x_train,x_test,y_train,y_test = split_data(clean)
    models, validation, best = train_models(x_train,y_train)
    metrics = evaluate_models(models,x_test,y_test)
    return dict(raw=raw, eda=eda, clean=clean, models=models, validation=validation,
                best=best, metrics=metrics, train=len(x_train), test=len(x_test))
