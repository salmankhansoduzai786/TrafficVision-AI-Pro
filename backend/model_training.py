"""Stage 6 — train three genuine classifiers in separate preprocessing pipelines."""
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score, StratifiedKFold
from threadpoolctl import threadpool_limits
from .data_preprocessing import make_preprocessor

@threadpool_limits.wrap(limits=1)
def train_models(x_train, y_train):
    candidates = {
        "Random Forest": RandomForestClassifier(n_estimators=65, max_depth=12, random_state=37, n_jobs=1),
        "Decision Tree": DecisionTreeClassifier(max_depth=8, random_state=37),
        "Logistic Regression": LogisticRegression(max_iter=500, random_state=37),
    }
    models, validation = {}, {}
    cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=37)
    for name, model in candidates.items():
        pipeline = Pipeline([("preprocess",make_preprocessor()),("classifier",model)])
        validation[name] = float(cross_val_score(pipeline, x_train, y_train, cv=cv, scoring="f1_macro").mean())
        models[name] = pipeline.fit(x_train, y_train)
    best = max(validation, key=validation.get)
    return models, validation, best
