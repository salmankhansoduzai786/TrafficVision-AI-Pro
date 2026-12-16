"""TrafficVision AI — run with python app.py (no API keys required)."""
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from backend.data_gathering import CITIES, WEATHER, DATA_PATH
from backend.data_analysis import analyze_data
from backend.pipeline import run_pipeline
from backend.traffic_prediction import predict_traffic
from backend.signal_control import smart_signal
from backend.route_planning import plan_routes, NODES

ROOT = Path(__file__).resolve().parent
app = FastAPI(title="TrafficVision AI", description="Educational simulated traffic intelligence")
app.mount("/static", StaticFiles(directory=ROOT/"static"), name="static")

class Prediction(BaseModel):
    city: str
    hour: int = Field(ge=0,le=23)
    day: Literal["Weekday","Weekend"]
    weather: Literal["Clear","Cloudy","Rain","Fog"]
    cars: int = Field(ge=0,le=3000)
    bikes: int = Field(ge=0,le=3000)
    buses: int = Field(ge=0,le=1000)
    trucks: int = Field(ge=0,le=1000)
    capacity: int = Field(ge=100,le=4000)
    incident: int = Field(ge=0,le=1)
    speed: float = Field(ge=0,le=100)

class Signal(BaseModel):
    north: int = Field(ge=0,le=200)
    east: int = Field(ge=0,le=200)
    south: int = Field(ge=0,le=200)
    west: int = Field(ge=0,le=200)
    cycle: int = Field(ge=64,le=180)

@app.get("/")
def home():
    return FileResponse(ROOT/"static"/"index.html")

@app.get("/api/info")
def info():
    p=run_pipeline()
    return {"cities":CITIES,"weather":WEATHER,"nodes":list(NODES),"records":p["eda"]["records"],"train":p["train"],"test":p["test"],
            "best":p["best"],"metrics":p["metrics"],"validation":p["validation"],"eda":p["eda"]}

def select_observations(city="All cities", day="All days", weather="All weather"):
    p=run_pipeline()
    d=p["raw"]
    if city!="All cities":
        if city not in CITIES: raise HTTPException(400,"Unknown city")
        d=d.loc[d.city==city]
    if day!="All days":
        if day not in ("Weekday","Weekend"): raise HTTPException(400,"Unknown day type")
        d=d.loc[d.day==day]
    if weather!="All weather":
        if weather not in WEATHER: raise HTTPException(400,"Unknown weather")
        d=d.loc[d.weather==weather]
    return d

@app.get("/api/analytics")
def analytics(city:str=Query("All cities"),day:str=Query("All days"),weather:str=Query("All weather")):
    d=select_observations(city,day,weather)
    if d.empty:
        raise HTTPException(404,"No observations match these filters. Try a different selection.")
    result=analyze_data(d)
    result["preview"]=d.head(25).fillna("").to_dict(orient="records")
    return result

@app.get("/api/download/filtered")
def download_filtered(city:str=Query("All cities"),day:str=Query("All days"),weather:str=Query("All weather")):
    d=select_observations(city,day,weather)
    return Response(d.to_csv(index=False),media_type="text/csv",
                    headers={"Content-Disposition":'attachment; filename="traffic_filtered.csv"'})

@app.post("/api/predict")
def predict(p:Prediction):
    if p.city not in CITIES:
        from fastapi import HTTPException
        raise HTTPException(400,"Unknown city")
    return predict_traffic(p.model_dump())

@app.post("/api/signal")
def signal(s:Signal):
    return smart_signal([s.north,s.east,s.south,s.west],s.cycle)

@app.get("/api/routes")
def routes(start:str="North Gate",end:str="Airport",traffic:float=Query(1,ge=0,le=3)):
    if start not in NODES or end not in NODES:
        from fastapi import HTTPException
        raise HTTPException(400,"Unknown network location")
    return plan_routes(start,end,traffic)

@app.get("/api/download")
def download():
    run_pipeline()
    return FileResponse(DATA_PATH,filename="traffic_data.csv",media_type="text/csv")

if __name__=="__main__":
    import uvicorn
    print("TrafficVision AI: open http://127.0.0.1:8000 in your browser")
    uvicorn.run(app,host="127.0.0.1",port=8000)
