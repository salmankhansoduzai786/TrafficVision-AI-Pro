"""Stage 1 — reproducible synthetic traffic observations, not live sensor data."""
from pathlib import Path
import numpy as np
import pandas as pd

CITIES = ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad",
          "Multan", "Peshawar", "Quetta", "Sialkot", "Gujranwala", "Hyderabad", "Bahawalpur"]
WEATHER = ["Clear", "Cloudy", "Rain", "Fog"]
DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "traffic_data.csv"

def gather_data(path=DATA_PATH, n=4800, seed=37):
    rng = np.random.default_rng(seed)
    city = rng.choice(CITIES, n)
    hour = rng.integers(0, 24, n)
    day = rng.choice(["Weekday", "Weekend"], n, p=[.71, .29])
    weather = rng.choice(WEATHER, n, p=[.57, .22, .14, .07])
    peak = ((hour >= 7) & (hour <= 9)) | ((hour >= 16) & (hour <= 19))
    capacity = rng.choice([450, 650, 850, 1100], n)
    incident = rng.binomial(1, .10, n)
    demand = np.clip(.32 + .36 * peak + .11 * (day == "Weekday") + .15 * np.isin(city, ["Lahore", "Karachi"]) + rng.normal(0, .20, n), .08, 1.55)
    cars = rng.poisson(capacity * demand * .57)
    bikes = rng.poisson(capacity * demand * .25)
    buses = rng.poisson(capacity * demand * .08)
    trucks = rng.poisson(capacity * demand * .10)
    volume = cars + bikes + buses + trucks
    pressure = volume/capacity + .13*(weather=="Rain") + .16*(weather=="Fog") + .19*incident + rng.normal(0, .09, n)
    speed = np.clip(68 - 38 * pressure + rng.normal(0, 7, n), 5, 80).round(1)
    congestion = np.select([pressure < .57, pressure < .93], ["Low", "Medium"], default="High")
    df = pd.DataFrame(dict(city=city, hour=hour, day=day, weather=weather, cars=cars,
         bikes=bikes, buses=buses, trucks=trucks, capacity=capacity, incident=incident,
         speed=speed, congestion=congestion))
    # Intentionally introduce a few missing feature values for the preprocessing lesson.
    for col in ["speed", "weather"]:
        df.loc[rng.choice(n, max(1, n//80), replace=False), col] = np.nan
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False)
    return df

if __name__ == "__main__":
    print(gather_data().shape)
