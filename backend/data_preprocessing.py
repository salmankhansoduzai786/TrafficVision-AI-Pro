"""Stage 4 — remove invalid rows; define an unfitted, leakage-safe preprocessor."""
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from .data_loading import FEATURES, TARGET

CATEGORICAL = ["city","day","weather"]
NUMERIC = [f for f in FEATURES if f not in CATEGORICAL]

def clean_data(df):
    return df.drop_duplicates().dropna(subset=[TARGET]).loc[lambda d:d[TARGET].isin(["Low","Medium","High"])].reset_index(drop=True)

def make_preprocessor():
    numeric = Pipeline([("imputation", SimpleImputer(strategy="median")),("scaling", StandardScaler())])
    categorical = Pipeline([("imputation", SimpleImputer(strategy="most_frequent")),("encoding", OneHotEncoder(handle_unknown="ignore"))])
    return ColumnTransformer([("numeric",numeric,NUMERIC),("categorical",categorical,CATEGORICAL)])
