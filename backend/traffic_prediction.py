"""Classify a user-provided traffic scenario with the selected trained pipeline."""
import pandas as pd
from .pipeline import run_pipeline
from .data_loading import FEATURES

def predict_traffic(values):
    p = run_pipeline()
    model = p["models"][p["best"]]
    row = pd.DataFrame([{k:values[k] for k in FEATURES}])
    label = str(model.predict(row)[0])
    probabilities = {str(k):float(v) for k,v in zip(model.classes_,model.predict_proba(row)[0])}
    return {"congestion":label,"confidence":probabilities[label],"probabilities":probabilities,"model":p["best"]}
