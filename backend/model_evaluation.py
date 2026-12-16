"""Stage 7 — score trained classifiers on the untouched holdout set."""
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, classification_report

LABELS = ["Low","Medium","High"]

def evaluate_models(models, x_test, y_test):
    result = {}
    for name, model in models.items():
        pred = model.predict(x_test)
        result[name] = {
            "accuracy":float(accuracy_score(y_test,pred)),
            "precision":float(precision_score(y_test,pred,average="macro",zero_division=0)),
            "recall":float(recall_score(y_test,pred,average="macro",zero_division=0)),
            "f1":float(f1_score(y_test,pred,average="macro",zero_division=0)),
            "matrix":confusion_matrix(y_test,pred,labels=LABELS).tolist(),
            "report":classification_report(y_test,pred,labels=LABELS,output_dict=True,zero_division=0),
        }
    return result
