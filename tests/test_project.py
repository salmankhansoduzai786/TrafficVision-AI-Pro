import unittest
from backend.pipeline import run_pipeline
from backend.traffic_prediction import predict_traffic
from backend.signal_control import smart_signal
from backend.route_planning import plan_routes

class TestProject(unittest.TestCase):
    def test_pipeline(self):
        p=run_pipeline()
        self.assertEqual(p["train"]+p["test"],len(p["clean"]))
        self.assertEqual(len(p["models"]),3)
        self.assertTrue(all(0<=m["accuracy"]<=1 for m in p["metrics"].values()))
        self.assertTrue(all(sum(map(sum,m["matrix"]))==p["test"] for m in p["metrics"].values()))
        row=p["clean"].dropna().iloc[0].to_dict()
        prediction=predict_traffic(row)
        self.assertIn(prediction["congestion"],["Low","Medium","High"])
        self.assertAlmostEqual(sum(prediction["probabilities"].values()),1.0)
    def test_additional_eda(self):
        from backend.data_analysis import analyze_data
        p=run_pipeline()
        d=p["raw"].loc[(p["raw"].city=="Lahore") & (p["raw"].day=="Weekday") & (p["raw"].weather=="Rain")]
        result=analyze_data(d)
        self.assertEqual(result["records"],len(d))
        self.assertEqual(len(result["hourly_metrics"]["volume"]),24)
        self.assertEqual(sum(sum(row) for row in result["heatmap_counts"]),len(d))
        self.assertEqual(result["weather_summary"][0]["weather"],"Rain")
    def test_signals(self):
        result=smart_signal([48,75,22,35],100)
        self.assertEqual(result["priority"],"East")
        self.assertEqual(sum(p["green"]+p["clearance"] for p in result["phases"]),100)
        self.assertTrue(all(p["green"]>=12 for p in result["phases"]))
    def test_routes(self):
        result=plan_routes("North Gate","Airport",1)
        routes=result["routes"]
        for r in routes.values():
            self.assertEqual(r["path"][0],"North Gate")
            self.assertEqual(r["path"][-1],"Airport")
        self.assertLessEqual(routes["A*"]["cost"],min(routes["BFS"]["cost"],routes["DFS"]["cost"]))
        self.assertEqual(plan_routes("Market","Market")["routes"]["A*"]["cost"],0)
if __name__=="__main__": unittest.main()
